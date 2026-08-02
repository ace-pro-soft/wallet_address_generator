# SDK and derivation matrix

All seed handling is local. The program does not send the mnemonic, BIP-39 seed, private keys, or derived child keys to an HTTP API.

## Primary and fallback providers

| Wallet group(s) | SDK/type | Derivation/address profile |
|---|---|---|
| Wallet Core-supported groups | `@trustwallet/wallet-core` — native WebAssembly wallet SDK | Wallet Core `CoinType` registry and each coin's configured default derivation path |
| `aleph_zero`, `astar`, `bittensor`, `enjin` | `@polkadot/keyring` + `@polkadot/util-crypto` — Substrate keyring SDK | `sr25519`, chain-specific SS58 prefix |
| `avalanche_x_chain` | `@avalanche-sdk/client` — official Avalanche client/account SDK | Mnemonic account, mainnet X-chain address |
| `initia` | `@initia/initia.js` — official Initia SDK | `MnemonicKey`, coin type 60, account/index 0 |
| `kaspa`, `stacks`, `starknet` | OKX Web3 coin SDKs — chain-specific wallet SDKs | Paths listed in `DERIVATION_PROFILES.md` |
| `ark`, `bitcoin_sv`, `ergo`, `saga` | `@scure/bip32`, `@scure/bip39`, `@scure/base`, `@noble/hashes` — standards libraries | Explicit BIP-44/EIP-3 profiles |
| `xdc_network` | Local EVM address formatter | Same 20-byte EVM account rendered with `xdc` prefix |
| `aleo` | `@demox-labs/aleo-hd-key` + `@provablehq/sdk` — Aleo HD adapter and official protocol SDK | Current compatibility path `m/44'/683'/0'/0'`; child seed converted to an Aleo private key and address |
| `casper` | `@scure/bip32` + `casper-js-sdk` — BIP-32 plus official Casper SDK validation | Secp256k1 Ledger profile `m/44'/506'/0'/0/0`; output is Casper public-key-hex |
| `iota` | `@iota/iota-sdk` — official TypeScript SDK | Ed25519 `m/44'/4218'/0'/0'/0'` and `toIotaAddress()` |
| `liquid_network` | `liquidjs-lib` + `slip77` + `tiny-secp256k1` — Liquid address SDK and deterministic blinding-key standard | Native SegWit `m/84'/1776'/0'/0/0`, then SLIP-77 confidential address |
| `nem` | `nem-sdk` + local hardened SLIP-10 adapter | Ed25519-SHA3 profile `m/44'/43'/0'`, NEM mainnet encoding |
| `radix` | `@radixdlt/radix-engine-toolkit` + `@noble/ed25519` + local SLIP-10 | 24-word CAP-26 account index 0 profile `m/44'/1022'/1'/525'/1460'/0'` |
| `turing_bitchain` | `tbc-lib-js` — chain wallet SDK | Published path `m/44'/236'/0'/1/0` |

## Groups not representable as a normal offline address from this one BIP-39 phrase

| Wallet group | Reason |
|---|---|
| `beldex` | Native CryptoNote seed/spend/view-key model; no verified portable mapping from an arbitrary BIP-39 phrase |
| `canton_network` | A party identifier is allocated/onboarded by a Canton participant |
| `electroneum` | Native CryptoNote-style seed/key model; no verified portable BIP-39 profile |
| `flow` | The protocol assigns the account address on-chain and associates keys with it |
| `hive` | The receiving identity is a registered account name, not an address computed only from a public key |
| `monero` | Native mnemonic plus spend/view keys; an arbitrary BIP-39 conversion would not match standard wallets |
| `pirate_chain` | Shielded Sapling/ZIP-32 wallet derivation requires a chain-specific audited profile not available in this JS build |
| `venom` | Address depends on the wallet smart-contract code/state and selected wallet contract version |
| `xpr_network` | The receiving identity is an on-chain registered account name |

The generator reports these nine groups as unresolved and never inserts a guessed value.
