export const UNRESOLVED_GROUPS = {
  beldex: 'Beldex uses CryptoNote-family native seed/spend/view-key handling; no verified portable BIP-39 mapping is enabled.',
  canton_network: 'A Canton party identifier is allocated and onboarded by a participant; it is not a normal offline wallet address derived from a seed.',
  electroneum: 'Electroneum uses CryptoNote-family native seed/key handling; no verified portable BIP-39 mapping is enabled.',
  flow: 'A Flow account address is assigned on-chain when the account is created and is then associated with public keys.',
  hive: 'Hive receiving identities are registered account names. A seed can derive owner/active keys but cannot create the account name offline.',
  monero: 'Monero uses its native mnemonic and spend/view-key model; mapping an arbitrary BIP-39 phrase would not reproduce standard Monero wallet addresses.',
  pirate_chain: 'Pirate Chain shielded addresses require its Sapling/ZIP-32 wallet profile; no audited local JavaScript profile is enabled.',
  venom: 'Venom addresses include wallet smart-contract code/state. The same public key can map to different addresses depending on wallet contract type.',
  xpr_network: 'XPR receiving identities are registered on-chain account names. A seed derives keys but does not create the account name.'
};

export const PROFILE_WARNINGS = {
  starknet: 'Generated with the OKX Starknet account profile. Starknet account addresses depend on the account contract implementation; verify against the intended wallet before receiving funds.',
  bittensor: 'Generated with a Polkadot.js-compatible sr25519 profile and SS58 format 42. Other wallet profiles can produce a different account from the same words.',
  aleph_zero: 'Generated with a Polkadot.js-compatible sr25519 profile. A Ledger/Trust-Wallet-style BIP32 profile may produce a different account.',
  astar: 'Generated with a Polkadot.js-compatible sr25519 profile. A Ledger/Trust-Wallet-style BIP32 profile may produce a different account.',
  enjin: 'Generated with a Polkadot.js-compatible sr25519 profile. A Ledger/Trust-Wallet-style BIP32 profile may produce a different account.',
  aleo: "Generated with the current Aleo SLIP-44 compatibility path m/44'/683'/0'/0'. Compare it with the exact Aleo wallet you intend to use.",
  casper: "Generated as a Casper secp256k1 public-key-hex using the Ledger profile m/44'/506'/0'/0/0. An Ed25519 Casper account will differ.",
  iota: "Generated with the current Move-based IOTA Ed25519 profile m/44'/4218'/0'/0'/0'. This is not a legacy Stardust/Firefly address.",
  liquid_network: "Generated as a single-signature native-SegWit confidential address using BIP84 coin type 1776 plus SLIP-77. It will not match Blockstream Green multisig or another wallet profile.",
  nem: "Generated with the NEM/Trezor-compatible SLIP-10 ed25519-sha3 path m/44'/43'/0'. NanoWallet's extended compatibility path may differ.",
  radix: "Generated with the Radix wallet-compatible CAP-26 account index 0 profile. The profile requires a 24-word phrase and can differ from legacy Olympia accounts.",
  turing_bitchain: "Generated using the TuringBitChain SDK profile m/44'/236'/0'/1/0 published by the chain project."
};
