# Derivation profiles

The same BIP-39 words do not define one universal account across every blockchain. A result also depends on the cryptographic curve, derivation path, address encoding, account index, signature scheme, smart-contract account type, and wallet implementation.

## Explicit fallback profiles

| Group | SDK/type and profile |
|---|---|
| `ark` | Standards libraries; `m/44'/111'/0'/0/0`, compressed secp256k1, ARK mainnet P2PKH |
| `bitcoin_sv` | Standards libraries; `m/44'/236'/0'/0/0`, legacy mainnet P2PKH |
| `ergo` | Standards libraries; EIP-3 `m/44'/429'/0'/0/0`, mainnet P2PK |
| `saga` | Standards libraries; Cosmos `m/44'/118'/0'/0/0`, Bech32 `saga` |
| `kaspa` | OKX SDK; `m/44'/111111'/0'/0/0` |
| `stacks` | OKX SDK; `m/44'/5757'/0'/0/0` |
| `starknet` | OKX SDK; `m/44'/9004'/0'/0/0` account-contract profile |
| `initia` | Initia.js `MnemonicKey`, account 0, index 0, coin type 60 |
| `aleph_zero` | Polkadot.js, `sr25519`, SS58 42 |
| `astar` | Polkadot.js, `sr25519`, SS58 5 |
| `bittensor` | Polkadot.js, `sr25519`, SS58 42 |
| `enjin` | Polkadot.js, `sr25519`, SS58 2135 |
| `avalanche_x_chain` | Avalanche Client SDK mnemonic account, mainnet X-chain |
| `xdc_network` | Same 20-byte EVM account, rendered with `xdc` prefix |
| `aleo` | Aleo HD adapter + Provable SDK; `m/44'/683'/0'/0'` |
| `casper` | BIP-32 + Casper JS SDK validation; secp256k1 `m/44'/506'/0'/0/0`, public-key-hex |
| `iota` | Official IOTA TypeScript SDK; Ed25519 `m/44'/4218'/0'/0'/0'` |
| `liquid_network` | LiquidJS native SegWit `m/84'/1776'/0'/0/0` plus SLIP-77 blinding key |
| `nem` | NEM SDK + hardened SLIP-10 Ed25519-SHA3 `m/44'/43'/0'` |
| `radix` | Radix Engine Toolkit; 24-word CAP-26 `m/44'/1022'/1'/525'/1460'/0'` |
| `turing_bitchain` | TuringBitChain SDK `m/44'/236'/0'/1/0` |

## Compatibility notes

- Aleo's HD adapter is retained as a compatibility layer; compare the result with the exact Aleo wallet application.
- Casper supports Ed25519 and secp256k1 accounts. This project deliberately selects the Ledger-compatible secp256k1 profile.
- Current IOTA Move addresses differ from legacy Stardust/Firefly-era addresses.
- The Liquid result is a single-signature confidential native-SegWit address and will not match Blockstream Green multisig.
- NEM NanoWallet compatibility paths can differ from the shorter Trezor/SEP profile selected here.
- Radix wallet compatibility requires a 24-word phrase; 12/15/18/21-word phrases leave `radix` unchanged.
- Starknet and Venom account addresses depend on a smart-contract account profile, not only the key.

Always import the same phrase into the exact intended wallet and compare addresses before receiving funds.
