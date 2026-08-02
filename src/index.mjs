#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { initWasm } from '@trustwallet/wallet-core';
import { deriveExtraAddresses } from './extra-derivers.mjs';
import { WALLET_GROUPS } from './groups.mjs';
import { PROFILE_WARNINGS, UNRESOLVED_GROUPS } from './limitations.mjs';
import {
  appendWalletAddress,
  readWalletDocument,
  writeWalletDocumentAtomic
} from './wallet-file.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.resolve(process.argv[2] || path.join(PROJECT_ROOT, 'wallets.json'));
const LOCK_PATH = `${OUTPUT_PATH}.lock`;

function clearTerminal() {
  if (process.stdout.isTTY) process.stdout.write('\x1b[2J\x1b[3J\x1b[H');
}

function overwrite(buffer) {
  if (Buffer.isBuffer(buffer) || buffer instanceof Uint8Array) buffer.fill(0);
}

function normalizeMnemonic(bytes) {
  return bytes.toString('utf8').trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Reads the phrase in raw mode. Earlier non-space characters are displayed as
 * asterisks while only the newest character is visible. The phrase is never
 * accepted through command-line arguments or environment variables.
 */
async function readMaskedMnemonic() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error('Run this program in an interactive terminal (TTY).');
  }

  process.stdout.write(
    'Enter the recovery phrase. Only the newest character is visible.\n' +
    'Press Enter when finished; Backspace edits; Ctrl+C cancels.\n\n> '
  );

  const chunks = [];
  let byteLength = 0;
  const stdin = process.stdin;
  const oldRaw = stdin.isRaw;
  stdin.setRawMode(true);
  stdin.resume();
  stdin.setEncoding(null);

  const render = () => {
    const joined = Buffer.concat(chunks, byteLength);
    const text = joined.toString('utf8');
    joined.fill(0);
    let display = '';
    for (let i = 0; i < text.length; i += 1) {
      const character = text[i];
      if (/\s/.test(character)) display += ' ';
      else display += i === text.length - 1 ? character : '*';
    }
    process.stdout.write(`\r\x1b[2K> ${display}`);
  };

  try {
    return await new Promise((resolve, reject) => {
      const cleanup = () => {
        stdin.off('data', onData);
        stdin.setRawMode(Boolean(oldRaw));
        stdin.pause();
      };

      const onData = (data) => {
        const input = Buffer.from(data);
        for (const byte of input) {
          if (byte === 3) {
            input.fill(0);
            cleanup();
            reject(new Error('Cancelled.'));
            return;
          }
          if (byte === 13 || byte === 10) {
            input.fill(0);
            const result = Buffer.concat(chunks, byteLength);
            for (const chunk of chunks) chunk.fill(0);
            chunks.length = 0;
            cleanup();
            process.stdout.write('\r\x1b[2K> [phrase received]\n');
            resolve(result);
            return;
          }
          if (byte === 8 || byte === 127) {
            if (byteLength > 0) {
              const current = Buffer.concat(chunks, byteLength);
              for (const chunk of chunks) chunk.fill(0);
              chunks.length = 0;
              const nextLength = current.length - 1;
              if (nextLength > 0) chunks.push(Buffer.from(current.subarray(0, nextLength)));
              byteLength = nextLength;
              current.fill(0);
            }
            render();
            continue;
          }
          if (byte >= 32 && byte <= 126) {
            chunks.push(Buffer.from([byte]));
            byteLength += 1;
            render();
          }
        }
        input.fill(0);
      };

      stdin.on('data', onData);
    });
  } finally {
    for (const chunk of chunks) chunk.fill(0);
    chunks.length = 0;
  }
}

function findCoinType(CoinType, candidates) {
  for (const name of candidates) {
    if (Object.prototype.hasOwnProperty.call(CoinType, name)) {
      return { name, value: CoinType[name] };
    }
  }

  const normalized = new Map(
    Object.keys(CoinType).map((key) => [key.replace(/[^a-z0-9]/gi, '').toLowerCase(), key])
  );
  for (const candidate of candidates) {
    const key = normalized.get(candidate.replace(/[^a-z0-9]/gi, '').toLowerCase());
    if (key) return { name: key, value: CoinType[key] };
  }
  return null;
}

function safeDelete(object) {
  try {
    if (object && typeof object.delete === 'function') object.delete();
  } catch {
    // Best-effort cleanup only.
  }
}

function acquireLock() {
  try {
    return fs.openSync(LOCK_PATH, 'wx', 0o600);
  } catch (error) {
    if (error && error.code === 'EEXIST') {
      throw new Error(`Another generator may already be updating this file: ${OUTPUT_PATH}`);
    }
    throw error;
  }
}

function incrementProvider(providerCounts, provider) {
  providerCounts.set(provider, (providerCounts.get(provider) ?? 0) + 1);
}

async function main() {
  let phraseBytes;
  let phrase = '';
  let wallet;
  let core;
  let lockFd;

  try {
    clearTerminal();
    console.log('OFFLINE PUBLIC-ADDRESS DERIVATION\n');

    // Validate and load the existing file before requesting sensitive input.
    const document = readWalletDocument(OUTPUT_PATH);
    lockFd = acquireLock();

    phraseBytes = await readMaskedMnemonic();
    phrase = normalizeMnemonic(phraseBytes);
    overwrite(phraseBytes);
    phraseBytes = undefined;

    const wordCount = phrase.split(' ').filter(Boolean).length;
    if (![12, 15, 18, 21, 24].includes(wordCount)) {
      throw new Error(`Expected 12/15/18/21/24 words, received ${wordCount}.`);
    }

    core = await initWasm();
    const { HDWallet, CoinType, Mnemonic } = core;

    if (Mnemonic?.isValid && !Mnemonic.isValid(phrase)) {
      throw new Error('The recovery phrase failed Wallet Core BIP-39 validation.');
    }

    wallet = HDWallet.createWithMnemonic(phrase, '');
    if (!wallet) throw new Error('Wallet Core could not create the HD wallet.');

    const stats = { added: 0, duplicate: 0, unresolved: 0, failed: 0, missing: 0 };
    const warnings = [];
    const trustNotes = new Map();
    const successfulGroups = new Set();
    const providerCounts = new Map();
    let evmAddress = '';

    for (const [groupName, config] of Object.entries(WALLET_GROUPS)) {
      if (!Object.prototype.hasOwnProperty.call(document, groupName)) {
        stats.missing += 1;
        warnings.push(`${groupName}: group is missing from the JSON file`);
        continue;
      }

      const match = findCoinType(CoinType, config.candidates);
      if (!match) {
        trustNotes.set(groupName, 'not present in the installed Wallet Core CoinType enum');
        continue;
      }

      try {
        const address = wallet.getAddressForCoin(match.value);
        if (!address || !address.trim()) {
          trustNotes.set(groupName, 'Wallet Core returned an empty address');
          continue;
        }

        const result = appendWalletAddress(document, groupName, address, {
          caseInsensitive: groupName === 'ethereum_virtual_machine'
        });
        successfulGroups.add(groupName);
        incrementProvider(providerCounts, 'Trust Wallet Core');
        if (groupName === 'ethereum_virtual_machine') evmAddress = address.trim();

        if (result.status === 'added') stats.added += 1;
        else if (result.status === 'duplicate') stats.duplicate += 1;
        else {
          stats.failed += 1;
          warnings.push(`${groupName}: could not append the Wallet Core address`);
        }
      } catch (error) {
        trustNotes.set(groupName, error instanceof Error ? error.message : String(error));
      }
    }

    const extras = await deriveExtraAddresses({
      mnemonic: phrase,
      evmAddress,
      document,
      skipGroups: successfulGroups
    });

    for (const item of extras.results) {
      try {
        const result = appendWalletAddress(document, item.groupName, item.address, {
          caseInsensitive: item.caseInsensitive
        });
        successfulGroups.add(item.groupName);
        incrementProvider(providerCounts, item.provider);
        if (result.status === 'added') stats.added += 1;
        else if (result.status === 'duplicate') stats.duplicate += 1;
        else {
          stats.failed += 1;
          warnings.push(`${item.groupName} [${item.provider}]: could not append address`);
        }
      } catch (error) {
        stats.failed += 1;
        warnings.push(
          `${item.groupName} [${item.provider}]: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    }
    warnings.push(...extras.warnings);

    for (const groupName of Object.keys(document)) {
      if (successfulGroups.has(groupName)) continue;
      stats.unresolved += 1;
      const reason = UNRESOLVED_GROUPS[groupName] ?? 'No enabled provider completed a compatible derivation.';
      const trustNote = trustNotes.get(groupName);
      warnings.push(
        `${groupName}: unresolved — ${reason}${trustNote ? ` Wallet Core: ${trustNote}.` : ''}`
      );
    }

    const profileNotes = [];
    for (const groupName of successfulGroups) {
      if (PROFILE_WARNINGS[groupName]) profileNotes.push(`${groupName}: ${PROFILE_WARNINGS[groupName]}`);
    }

    writeWalletDocumentAtomic(OUTPUT_PATH, document);

    // This summary contains no seed/private-key data.
    clearTerminal();
    console.log('Wallet JSON updated successfully.');
    console.log(`File: ${OUTPUT_PATH}`);
    console.log(`Added: ${stats.added}; already present: ${stats.duplicate}.`);
    console.log(`Derived this run: ${successfulGroups.size}/${Object.keys(document).length} wallet groups.`);
    console.log('Providers used:');
    for (const [provider, count] of providerCounts) console.log(`  - ${provider}: ${count}`);

    if (profileNotes.length > 0) {
      console.log('\nCompatibility notes:');
      for (const note of profileNotes) console.log(`  - ${note}`);
    }

    if (warnings.length > 0 || stats.missing || stats.failed) {
      console.log(
        `\nWarnings: ${stats.unresolved} unresolved, ${stats.failed} append failures, ${stats.missing} missing groups.`
      );
      for (const warning of [...new Set(warnings)]) console.log(`  - ${warning}`);
    }
  } finally {
    overwrite(phraseBytes);
    phraseBytes = undefined;
    safeDelete(wallet);
    wallet = undefined;
    core = undefined;
    phrase = '';

    if (lockFd !== undefined) {
      try { fs.closeSync(lockFd); } catch { /* best effort */ }
      try { fs.rmSync(LOCK_PATH, { force: true }); } catch { /* best effort */ }
    }

    if (global.gc) {
      try { global.gc(); global.gc(); } catch { /* best effort */ }
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    clearTerminal();
    console.error(`ERROR: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  });
