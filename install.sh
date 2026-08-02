#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

PROJECT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
cd "$PROJECT_DIR"

fail() {
  printf 'ERROR: %s\n' "$1" >&2
  exit 1
}

command -v node >/dev/null 2>&1 || fail 'Node.js 20 through 24 is required.'
command -v npm >/dev/null 2>&1 || fail 'npm is required.'

NODE_MAJOR="$(node -p 'Number(process.versions.node.split(".")[0])')"
[[ "$NODE_MAJOR" =~ ^[0-9]+$ ]] || fail 'Could not determine the installed Node.js version.'
(( NODE_MAJOR >= 20 && NODE_MAJOR < 25 )) || \
  fail "Supported Node.js versions are 20 through 24; found $(node --version)."

printf 'Installing multi-chain address providers in: %s\n' "$PROJECT_DIR"
printf 'Node.js: %s\n' "$(node --version)"
printf 'npm: %s\n\n' "$(npm --version)"

# A failed npm run can leave a partial package tree. Remove only generated
# dependencies; wallets.json and all project files remain untouched.
if [[ -d node_modules ]]; then
  printf 'Removing incomplete node_modules from a previous installation...\n'
  rm -rf -- node_modules
fi

# @okxweb3/crypto-lib@2.4.10 invokes `patch-package` from an npm lifecycle
# script. Bootstrap the executable before installing the OKX SDK packages.
printf 'Bootstrapping patch-package required by the OKX SDK...\n'
npm install --ignore-scripts --no-audit --no-fund --no-save patch-package@8.0.1

printf '\nInstalling pinned project dependencies...\n'
# @iota/iota-sdk is pinned to 1.6.1 for Node 20/22 compatibility. The current
# 1.15.x release requires Node 24.
npm install --no-audit --no-fund

printf '\nValidating source and local tests...\n'
npm run check
npm test

chmod 700 "$PROJECT_DIR/run.sh" "$PROJECT_DIR/install.sh"
chmod 600 "$PROJECT_DIR/wallets.json"

printf '\nInstallation complete.\n'
printf 'Run: ./run.sh\n'
printf 'Custom JSON path: ./run.sh /safe/path/wallets.json\n'
