#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

PROJECT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
cd "$PROJECT_DIR"

fail() {
  printf 'ERROR: %s\n' "$1" >&2
  exit 1
}

[[ -t 0 && -t 1 ]] || fail 'Run this script directly in an interactive terminal.'
command -v node >/dev/null 2>&1 || fail 'Node.js 20 or newer is required. Run ./install.sh first.'

NODE_MAJOR="$(node -p 'Number(process.versions.node.split(".")[0])')"
[[ "$NODE_MAJOR" =~ ^[0-9]+$ ]] || fail 'Could not determine the installed Node.js version.'
(( NODE_MAJOR >= 20 )) || fail "Node.js 20 or newer is required; found $(node --version)."

REQUIRED_PACKAGES=(
  '@trustwallet/wallet-core'
  '@polkadot/keyring'
  '@polkadot/util-crypto'
  '@avalanche-sdk/client'
  '@initia/initia.js'
  '@okxweb3/coin-kaspa'
  '@okxweb3/coin-stacks'
  '@okxweb3/coin-starknet'
  '@scure/bip32'
  '@scure/bip39'
  '@scure/base'
  '@noble/hashes'
  '@noble/ed25519'
  '@demox-labs/aleo-hd-key'
  '@provablehq/sdk'
  '@iota/iota-sdk'
  '@radixdlt/radix-engine-toolkit'
  'casper-js-sdk'
  'liquidjs-lib'
  'nem-sdk'
  'slip77'
  'tbc-lib-js'
  'tiny-secp256k1'
)

for package in "${REQUIRED_PACKAGES[@]}"; do
  [[ -d "$PROJECT_DIR/node_modules/$package" ]] || \
    fail "Dependency $package is missing. Run ./install.sh first."
done

if (( $# > 1 )); then
  fail 'Usage: ./run.sh [wallet-json-file]'
fi

OUTPUT_FILE="${1:-$PROJECT_DIR/wallets.json}"
[[ -f "$OUTPUT_FILE" ]] || fail "Wallet JSON file does not exist: $OUTPUT_FILE"

exec node --expose-gc "$PROJECT_DIR/src/index.mjs" "$OUTPUT_FILE"
