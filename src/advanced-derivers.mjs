import { createRequire } from 'node:module';
import { extractAddress } from './address-codecs.mjs';
import { deriveSlip10PrivateKey } from './slip10.mjs';

const require = createRequire(import.meta.url);

function wipe(value) {
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) value.fill(0);
}

function safeDelete(value) {
  try {
    value?.delete?.();
  } catch {
    // Best-effort cleanup for WASM-backed objects.
  }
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

async function getBip39Seed(mnemonic) {
  const { mnemonicToSeedSync } = await import('@scure/bip39');
  return Buffer.from(mnemonicToSeedSync(mnemonic));
}

async function deriveAleo({ mnemonic, document, skipGroups, results, warnings }) {
  const groupName = 'aleo';
  if (!shouldRun(groupName, document, skipGroups)) return;

  let seed;
  let childSeed;
  let privateKey;
  let addressObject;
  try {
    seed = await getBip39Seed(mnemonic);
    const hdModule = await import('@demox-labs/aleo-hd-key');
    const derivePath = hdModule.derivePath ?? hdModule.default?.derivePath;
    if (typeof derivePath !== 'function') throw new Error('derivePath() export was not found.');

    const derived = derivePath("m/44'/683'/0'/0'", seed.toString('hex'));
    childSeed = Buffer.from(derived.seed ?? derived.key ?? derived.privateKey ?? derived);
    if (childSeed.length !== 32) throw new Error(`Expected a 32-byte Aleo child seed, got ${childSeed.length}.`);

    let sdk;
    try {
      sdk = await import('@provablehq/sdk/mainnet.js');
    } catch {
      sdk = await import('@provablehq/sdk');
    }
    const PrivateKey = sdk.PrivateKey ?? sdk.default?.PrivateKey;
    if (!PrivateKey) throw new Error('Provable SDK PrivateKey export was not found.');

    const fromSeed = PrivateKey.from_seed_unchecked ?? PrivateKey.fromSeedUnchecked;
    if (typeof fromSeed !== 'function') throw new Error('PrivateKey.from_seed_unchecked() is unavailable.');
    privateKey = fromSeed.call(PrivateKey, Uint8Array.from(childSeed));

    addressObject = privateKey.to_address?.() ?? privateKey.toAddress?.() ?? privateKey.address?.();
    const address = addressObject?.to_string?.() ?? addressObject?.toString?.();
    addResult(results, groupName, address, "Aleo HD adapter + Provable SDK m/44'/683'/0'/0'");
  } catch (error) {
    warnings.push(`${groupName} [Aleo/Provable SDK]: ${message(error)}`);
  } finally {
    safeDelete(addressObject);
    safeDelete(privateKey);
    wipe(childSeed);
    wipe(seed);
  }
}

async function deriveCasper({ mnemonic, document, skipGroups, results, warnings }) {
  const groupName = 'casper';
  if (!shouldRun(groupName, document, skipGroups)) return;

  let seed;
  let publicKey;
  try {
    const [{ HDKey }, casper] = await Promise.all([
      import('@scure/bip32'),
      import('casper-js-sdk')
    ]);
    seed = await getBip39Seed(mnemonic);
    const node = HDKey.fromMasterSeed(seed).derive("m/44'/506'/0'/0/0");
    if (!node.publicKey) throw new Error('No Casper secp256k1 public key was derived.');
    publicKey = Buffer.from(node.publicKey);

    // Casper public-key-hex = algorithm tag 0x02 + compressed secp256k1 key.
    const publicKeyHex = `02${publicKey.toString('hex')}`;
    const PublicKey = casper.PublicKey ?? casper.CLPublicKey ?? casper.default?.PublicKey;
    if (PublicKey?.fromHex) PublicKey.fromHex(publicKeyHex);
    addResult(results, groupName, publicKeyHex, "Casper JS SDK / Ledger secp256k1 m/44'/506'/0'/0/0");
  } catch (error) {
    warnings.push(`${groupName} [Casper JS SDK]: ${message(error)}`);
  } finally {
    wipe(publicKey);
    wipe(seed);
  }
}

async function deriveIota({ mnemonic, document, skipGroups, results, warnings }) {
  const groupName = 'iota';
  if (!shouldRun(groupName, document, skipGroups)) return;

  let keypair;
  try {
    const { Ed25519Keypair } = await import('@iota/iota-sdk/keypairs/ed25519');
    keypair = Ed25519Keypair.deriveKeypair(mnemonic, "m/44'/4218'/0'/0'/0'");
    const address = keypair.getPublicKey?.().toIotaAddress?.() ?? keypair.toIotaAddress?.();
    addResult(results, groupName, address, "Official IOTA TS SDK Ed25519 m/44'/4218'/0'/0'/0'");
  } catch (error) {
    warnings.push(`${groupName} [IOTA TS SDK]: ${message(error)}`);
  } finally {
    keypair = undefined;
  }
}

async function deriveNem({ mnemonic, document, skipGroups, results, warnings }) {
  const groupName = 'nem';
  if (!shouldRun(groupName, document, skipGroups)) return;

  let seed;
  let privateKey;
  try {
    seed = await getBip39Seed(mnemonic);
    privateKey = deriveSlip10PrivateKey(seed, "m/44'/43'/0'", 'ed25519-sha3 seed');

    const loaded = require('nem-sdk');
    const nem = loaded.default ?? loaded;
    const keyPair = nem.crypto.keyPair.create(privateKey.toString('hex'));
    const publicKey = keyPair.publicKey.toString();
    const address = nem.model.address.toAddress(publicKey, nem.model.network.data.mainnet.id);
    addResult(results, groupName, address, "NEM SDK + SLIP-10 ed25519-sha3 m/44'/43'/0'");
  } catch (error) {
    warnings.push(`${groupName} [NEM SDK]: ${message(error)}`);
  } finally {
    wipe(privateKey);
    wipe(seed);
  }
}

async function deriveRadix({ mnemonic, document, skipGroups, results, warnings }) {
  const groupName = 'radix';
  if (!shouldRun(groupName, document, skipGroups)) return;

  const wordCount = mnemonic.split(' ').filter(Boolean).length;
  if (wordCount !== 24) {
    warnings.push(`${groupName} [Radix wallet-compatible profile]: official compatibility requires a 24-word mnemonic; received ${wordCount}.`);
    return;
  }

  let seed;
  let privateKey;
  let publicKeyBytes;
  try {
    seed = await getBip39Seed(mnemonic);
    privateKey = deriveSlip10PrivateKey(
      seed,
      "m/44'/1022'/1'/525'/1460'/0'",
      'ed25519 seed'
    );

    const [{ getPublicKeyAsync }, toolkit] = await Promise.all([
      import('@noble/ed25519'),
      import('@radixdlt/radix-engine-toolkit')
    ]);
    publicKeyBytes = Buffer.from(await getPublicKeyAsync(privateKey));

    const PublicKey = toolkit.PublicKey ?? toolkit.default?.PublicKey;
    const NetworkId = toolkit.NetworkId ?? toolkit.default?.NetworkId;
    const RadixEngineToolkit = toolkit.RadixEngineToolkit ?? toolkit.default?.RadixEngineToolkit;
    if (!PublicKey?.Ed25519 || !RadixEngineToolkit?.Derive || NetworkId?.Mainnet === undefined) {
      throw new Error('Required Radix Engine Toolkit exports were not found.');
    }

    const publicKeyHex = publicKeyBytes.toString('hex');
    const radixPublicKey = typeof PublicKey.Ed25519 === 'function'
      ? new PublicKey.Ed25519(publicKeyHex)
      : PublicKey.ed25519?.(publicKeyHex);
    if (!radixPublicKey) throw new Error('Could not construct the Radix Ed25519 public key.');

    const derive = RadixEngineToolkit.Derive.virtualAccountAddressFromPublicKey;
    const addressObject = await Promise.resolve(derive(radixPublicKey, NetworkId.Mainnet));
    const address = addressObject?.address ?? addressObject?.toString?.() ?? addressObject;
    addResult(results, groupName, address, 'Official Radix Engine Toolkit / CAP-26 index 0');
  } catch (error) {
    warnings.push(`${groupName} [Radix Engine Toolkit]: ${message(error)}`);
  } finally {
    wipe(publicKeyBytes);
    wipe(privateKey);
    wipe(seed);
  }
}

async function deriveTuringBitChain({ mnemonic, document, skipGroups, results, warnings }) {
  const groupName = 'turing_bitchain';
  if (!shouldRun(groupName, document, skipGroups)) return;

  let hdPrivateKey;
  let child;
  let privateKey;
  try {
    let loaded;
    try {
      loaded = require('tbc-lib-js/lib/mnemonic/mnemonic');
    } catch {
      const tbc = require('tbc-lib-js');
      loaded = tbc.Mnemonic ?? tbc.default?.Mnemonic;
    }
    const Mnemonic = loaded.default ?? loaded;
    if (!Mnemonic?.fromString) throw new Error('TuringBitChain Mnemonic API was not found.');
    const phrase = Mnemonic.fromString(mnemonic, Mnemonic.Words.ENGLISH);
    hdPrivateKey = phrase.toHDPrivateKey('', 'livenet');
    child = hdPrivateKey.deriveChild("m/44'/236'/0'/1/0");
    privateKey = child.privateKey;
    addResult(
      results,
      groupName,
      privateKey.toAddress().toString(),
      "TuringBitChain tbc-lib-js m/44'/236'/0'/1/0"
    );
  } catch (error) {
    warnings.push(`${groupName} [tbc-lib-js]: ${message(error)}`);
  } finally {
    privateKey = undefined;
    child = undefined;
    hdPrivateKey = undefined;
  }
}

async function deriveLiquid({ mnemonic, document, skipGroups, results, warnings }) {
  const groupName = 'liquid_network';
  if (!shouldRun(groupName, document, skipGroups)) return;

  let seed;
  let publicKey;
  let blindingPrivateKey;
  let blindingPublicKey;
  try {
    const [{ HDKey }, liquidModule, slip77Module] = await Promise.all([
      import('@scure/bip32'),
      import('liquidjs-lib'),
      import('slip77')
    ]);
    const liquid = liquidModule.default ?? liquidModule;
    const eccModule = await import('tiny-secp256k1');
    const ecc = eccModule.default ?? eccModule;
    const SLIP77Factory = slip77Module.SLIP77Factory
      ?? slip77Module.default?.SLIP77Factory
      ?? slip77Module.default;
    if (typeof SLIP77Factory !== 'function') throw new Error('SLIP77Factory export was not found.');
    const slip77 = SLIP77Factory(ecc);
    seed = await getBip39Seed(mnemonic);

    const node = HDKey.fromMasterSeed(seed).derive("m/84'/1776'/0'/0/0");
    if (!node.publicKey) throw new Error('No Liquid public key was derived.');
    publicKey = Buffer.from(node.publicKey);

    const payment = liquid.payments.p2wpkh({ pubkey: publicKey, network: liquid.networks.liquid });
    if (!payment.address || !payment.output) throw new Error('Liquid p2wpkh payment construction failed.');

    const blindingNode = slip77.fromSeed(seed).derive(payment.output);
    blindingPrivateKey = Buffer.from(blindingNode.privateKey);
    blindingPublicKey = Buffer.from(blindingNode.publicKey);
    const confidential = liquid.address.toConfidential(payment.address, blindingPublicKey);
    addResult(results, groupName, confidential, 'liquidjs-lib + SLIP-77 confidential BIP84/1776');
  } catch (error) {
    warnings.push(`${groupName} [liquidjs-lib/SLIP-77]: ${message(error)}`);
  } finally {
    wipe(blindingPublicKey);
    wipe(blindingPrivateKey);
    wipe(publicKey);
    wipe(seed);
  }
}

export async function deriveAdvancedAddresses(context) {
  const results = [];
  const warnings = [];
  const enriched = { ...context, results, warnings };

  await deriveAleo(enriched);
  await deriveCasper(enriched);
  await deriveIota(enriched);
  await deriveNem(enriched);
  await deriveRadix(enriched);
  await deriveTuringBitChain(enriched);
  await deriveLiquid(enriched);

  return { results, warnings };
}
