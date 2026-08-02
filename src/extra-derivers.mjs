import { deriveAdvancedAddresses } from './advanced-derivers.mjs';
import {
  base58Encode,
  extractAddress,
  hash160,
  p2pkhAddress,
  toXdcAddress
} from './address-codecs.mjs';

function wipe(value) {
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) value.fill(0);
}

function message(error) {
  return error instanceof Error ? error.message : String(error);
}

function shouldRun(groupName, document, skipGroups) {
  return Object.prototype.hasOwnProperty.call(document, groupName) && !skipGroups.has(groupName);
}

function addResult(results, groupName, address, provider, options = {}) {
  results.push({
    groupName,
    address: extractAddress(address),
    provider,
    caseInsensitive: Boolean(options.caseInsensitive)
  });
}

async function deriveStandards({ mnemonic, document, skipGroups, results, warnings }) {
  const wanted = ['ark', 'bitcoin_sv', 'ergo', 'saga'].filter((group) =>
    shouldRun(group, document, skipGroups)
  );
  if (wanted.length === 0) return;

  let seed;
  try {
    const [{ HDKey }, { mnemonicToSeedSync }, { bech32 }, { blake2b }] = await Promise.all([
      import('@scure/bip32'),
      import('@scure/bip39'),
      import('@scure/base'),
      import('@noble/hashes/blake2b')
    ]);

    seed = mnemonicToSeedSync(mnemonic);
    const root = HDKey.fromMasterSeed(seed);

    const publicKeyAt = (path) => {
      const key = root.derive(path);
      if (!key.publicKey) throw new Error(`No public key was derived at ${path}.`);
      return Buffer.from(key.publicKey);
    };

    if (wanted.includes('ark')) {
      try {
        const publicKey = publicKeyAt("m/44'/111'/0'/0/0");
        try {
          addResult(results, 'ark', p2pkhAddress(publicKey, 0x17), 'BIP44/ARK');
        } finally {
          publicKey.fill(0);
        }
      } catch (error) {
        warnings.push(`ark [BIP44/ARK]: ${message(error)}`);
      }
    }

    if (wanted.includes('bitcoin_sv')) {
      try {
        const publicKey = publicKeyAt("m/44'/236'/0'/0/0");
        try {
          addResult(results, 'bitcoin_sv', p2pkhAddress(publicKey, 0x00), 'BIP44/Bitcoin SV');
        } finally {
          publicKey.fill(0);
        }
      } catch (error) {
        warnings.push(`bitcoin_sv [BIP44/Bitcoin SV]: ${message(error)}`);
      }
    }

    if (wanted.includes('saga')) {
      try {
        const publicKey = publicKeyAt("m/44'/118'/0'/0/0");
        const digest = hash160(publicKey);
        try {
          const address = bech32.encode('saga', bech32.toWords(digest), 90);
          addResult(results, 'saga', address, 'Cosmos BIP44/saga');
        } finally {
          publicKey.fill(0);
          digest.fill(0);
        }
      } catch (error) {
        warnings.push(`saga [Cosmos BIP44/saga]: ${message(error)}`);
      }
    }

    if (wanted.includes('ergo')) {
      try {
        const publicKey = publicKeyAt("m/44'/429'/0'/0/0");
        const payload = Buffer.concat([Buffer.from([0x01]), publicKey]);
        const fullChecksum = Buffer.from(blake2b(payload, { dkLen: 32 }));
        const encoded = Buffer.concat([payload, fullChecksum.subarray(0, 4)]);
        try {
          addResult(results, 'ergo', base58Encode(encoded), 'Ergo EIP-3');
        } finally {
          publicKey.fill(0);
          payload.fill(0);
          fullChecksum.fill(0);
          encoded.fill(0);
        }
      } catch (error) {
        warnings.push(`ergo [Ergo EIP-3]: ${message(error)}`);
      }
    }
  } catch (error) {
    for (const groupName of wanted) {
      warnings.push(`${groupName} [standards module]: ${message(error)}`);
    }
  } finally {
    wipe(seed);
    seed = undefined;
  }
}

async function deriveSubstrate({ mnemonic, document, skipGroups, results, warnings }) {
  const profiles = [
    ['aleph_zero', 42],
    ['astar', 5],
    ['bittensor', 42],
    ['enjin', 2135]
  ].filter(([groupName]) => shouldRun(groupName, document, skipGroups));
  if (profiles.length === 0) return;

  let pair;
  try {
    const [{ Keyring }, { cryptoWaitReady, encodeAddress }] = await Promise.all([
      import('@polkadot/keyring'),
      import('@polkadot/util-crypto')
    ]);
    const ready = await cryptoWaitReady();
    if (!ready) throw new Error('Polkadot cryptography initialization failed.');

    const keyring = new Keyring({ type: 'sr25519' });
    pair = keyring.addFromUri(mnemonic);
    for (const [groupName, prefix] of profiles) {
      try {
        addResult(
          results,
          groupName,
          encodeAddress(pair.publicKey, prefix),
          `Polkadot.js sr25519/SS58-${prefix}`
        );
      } catch (error) {
        warnings.push(`${groupName} [Polkadot.js]: ${message(error)}`);
      }
    }
  } catch (error) {
    for (const [groupName] of profiles) warnings.push(`${groupName} [Polkadot.js]: ${message(error)}`);
  } finally {
    try { pair?.lock?.(); } catch { /* best effort */ }
    pair = undefined;
  }
}

async function deriveAvalanche({ mnemonic, document, skipGroups, results, warnings }) {
  const groupName = 'avalanche_x_chain';
  if (!shouldRun(groupName, document, skipGroups)) return;

  try {
    const { mnemonicsToAvalancheAccount } = await import('@avalanche-sdk/client/accounts');
    if (typeof mnemonicsToAvalancheAccount !== 'function') {
      throw new Error('mnemonicsToAvalancheAccount() is unavailable in the installed SDK.');
    }
    const account = mnemonicsToAvalancheAccount(mnemonic);
    addResult(results, groupName, account.getXPAddress('X', 'avax'), 'Avalanche Client SDK');
  } catch (error) {
    warnings.push(`${groupName} [Avalanche SDK]: ${message(error)}`);
  }
}

async function deriveInitia({ mnemonic, document, skipGroups, results, warnings }) {
  const groupName = 'initia';
  if (!shouldRun(groupName, document, skipGroups)) return;

  try {
    const { MnemonicKey } = await import('@initia/initia.js');
    const key = new MnemonicKey({ mnemonic, account: 0, index: 0, coinType: 60 });
    addResult(results, groupName, key.accAddress, 'Initia.js MnemonicKey');
  } catch (error) {
    warnings.push(`${groupName} [Initia.js]: ${message(error)}`);
  }
}

async function deriveOkxAddress({
  groupName,
  packageName,
  className,
  hdPath,
  mnemonic,
  document,
  skipGroups,
  results,
  warnings
}) {
  if (!shouldRun(groupName, document, skipGroups)) return;

  let privateKey = '';
  try {
    const module = await import(packageName);
    const WalletClass = module[className] ?? module.default?.[className];
    if (typeof WalletClass !== 'function') throw new Error(`${className} export was not found.`);

    const wallet = new WalletClass();
    privateKey = await wallet.getDerivedPrivateKey({ mnemonic, hdPath });
    const address = await wallet.getNewAddress({ privateKey });
    addResult(results, groupName, address, `OKX ${className} ${hdPath}`);
  } catch (error) {
    warnings.push(`${groupName} [OKX SDK]: ${message(error)}`);
  } finally {
    privateKey = '';
  }
}

async function deriveOkx({ mnemonic, document, skipGroups, results, warnings }) {
  const profiles = [
    {
      groupName: 'kaspa',
      packageName: '@okxweb3/coin-kaspa',
      className: 'KaspaWallet',
      hdPath: "m/44'/111111'/0'/0/0"
    },
    {
      groupName: 'stacks',
      packageName: '@okxweb3/coin-stacks',
      className: 'StxWallet',
      hdPath: "m/44'/5757'/0'/0/0"
    },
    {
      groupName: 'starknet',
      packageName: '@okxweb3/coin-starknet',
      className: 'StarknetWallet',
      hdPath: "m/44'/9004'/0'/0/0"
    }
  ];

  for (const profile of profiles) {
    await deriveOkxAddress({ ...profile, mnemonic, document, skipGroups, results, warnings });
  }
}

function deriveXdc({ evmAddress, document, skipGroups, results, warnings }) {
  const groupName = 'xdc_network';
  if (!shouldRun(groupName, document, skipGroups)) return;
  try {
    addResult(results, groupName, toXdcAddress(evmAddress), 'EVM/XDC address encoding', {
      caseInsensitive: true
    });
  } catch (error) {
    warnings.push(`${groupName} [EVM/XDC]: ${message(error)}`);
  }
}

export async function deriveExtraAddresses({ mnemonic, evmAddress, document, skipGroups }) {
  const results = [];
  const warnings = [];
  const context = { mnemonic, evmAddress, document, skipGroups, results, warnings };

  await deriveStandards(context);
  await deriveSubstrate(context);
  await deriveAvalanche(context);
  await deriveInitia(context);
  await deriveOkx(context);
  deriveXdc(context);

  const advancedSkipGroups = new Set(skipGroups);
  for (const item of results) advancedSkipGroups.add(item.groupName);
  const advanced = await deriveAdvancedAddresses({
    mnemonic,
    evmAddress,
    document,
    skipGroups: advancedSkipGroups
  });
  results.push(...advanced.results);
  warnings.push(...advanced.warnings);

  return { results, warnings };
}
