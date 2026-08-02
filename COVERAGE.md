# Coverage for the supplied result file

The supplied `wallets.json` contains 90 wallet groups:

- 60 groups already had an address in the supplied result.
- The previous hybrid version attempted 14 additional empty groups.
- This version adds 7 more local derivation profiles.
- Intended maximum coverage is now **81 of 90 groups**.
- 9 groups remain explicitly unresolved because their final receiving identity is not a normal portable address derivable from this one BIP-39 phrase.

## Added in this version

- `aleo`
- `casper`
- `iota`
- `liquid_network`
- `nem`
- `radix`
- `turing_bitchain`

## Previously added fallback profiles

- `aleph_zero`
- `ark`
- `astar`
- `avalanche_x_chain`
- `bitcoin_sv`
- `bittensor`
- `enjin`
- `ergo`
- `initia`
- `kaspa`
- `saga`
- `stacks`
- `starknet`
- `xdc_network`

## Intentionally unresolved

- `beldex`
- `canton_network`
- `electroneum`
- `flow`
- `hive`
- `monero`
- `pirate_chain`
- `venom`
- `xpr_network`

See `SDK_MATRIX.md` for the SDK type and reason for every remaining unresolved group.
