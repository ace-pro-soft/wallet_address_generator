# Multi-provider Wallet Address JSON Generator

This local CLI accepts one BIP-39 recovery phrase and appends derived **public addresses** to the `wallets` arrays in `wallets.json`.

It uses Trust Wallet Core first, followed by local chain-specific SDKs and standards implementations. No seed or private key is sent to a remote API. See `SDK_MATRIX.md` for the exact SDK type used for each wallet group.

## Coverage

For the included 90-group JSON, this version targets up to **81 groups** from one phrase. Nine groups remain explicitly unresolved because their final receiving identity requires on-chain account creation/registration, a smart-contract wallet profile, or a native non-BIP39 seed model. The program leaves those arrays unchanged instead of inventing unusable addresses.

## Install and run

Requires Node.js 20 or newer on Linux or macOS:

```bash
chmod +x install.sh run.sh
./install.sh
./run.sh
```

Use another existing JSON file:

```bash
./run.sh /safe/path/wallets.json
```

The optional argument is only the JSON path. The recovery phrase cannot be supplied through a command argument or environment variable.

## Behavior

1. Loads and validates the existing JSON before requesting sensitive input.
2. Reads the phrase in raw terminal mode; earlier characters become `*` and only the newest character remains visible.
3. Derives Wallet Core addresses, then runs local fallback providers for unresolved groups.
4. Appends only new public addresses and preserves existing `wallets` entries and `chains` metadata.
5. Writes through a temporary file and atomic rename.
6. Prints provider names, compatibility warnings, and unresolved groups.
7. Overwrites mutable buffers where possible, releases SDK objects, requests garbage collection, clears the terminal, and exits.

## Files

- `SDK_MATRIX.md`: exact SDK/type selected for each supported and unresolved group.
- `DERIVATION_PROFILES.md`: derivation paths and wallet compatibility details.
- `COVERAGE.md`: coverage accounting for the supplied JSON structure.

## Safety

- Never paste a valuable phrase into ChatGPT, a website, or a remote server.
- Inspect dependencies and source before installation; wallet SDKs are security-sensitive supply-chain dependencies.
- Run on a trusted offline machine and first test with a newly generated empty phrase.
- Compare every generated address with the exact wallet application before receiving funds.

Node.js cannot guarantee forensic memory erasure because immutable strings, garbage collection, native/WASM memory, swap, hibernation, crash dumps, VM snapshots, terminal software, or malware may retain copies.

## Node 22 installation compatibility

Version 4.0.1 pins `@iota/iota-sdk` to `1.6.1`, which supports Node.js 20+, instead of installing `1.15.x`, which requires Node.js 24. The installer also bootstraps `patch-package` before installing the OKX SDK packages because `@okxweb3/crypto-lib@2.4.10` invokes that command during its lifecycle script.

After an installation failure, rerun:

```bash
./install.sh
```

The script deletes only the incomplete `node_modules` directory. It does not delete or replace `wallets.json`.
