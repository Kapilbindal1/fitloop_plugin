#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

NODE_BIN="${NODE_BIN:-$(command -v node || true)}"
if [[ -x "$HOME/.local/bin/node" ]]; then
  if [[ -z "$NODE_BIN" ]] || ! "$NODE_BIN" -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)' 2>/dev/null; then
    NODE_BIN="$HOME/.local/bin/node"
  fi
fi

if [[ -z "$NODE_BIN" ]] || ! "$NODE_BIN" -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)' 2>/dev/null; then
  echo "Error: Node.js 22+ is required for coverage." >&2
  exit 1
fi

run_cov() {
  local src="$1"
  local test_file="$2"
  "$NODE_BIN" \
    --experimental-strip-types \
    --no-warnings \
    --import ./scripts/coverage-hooks.mjs \
    --test \
    --experimental-test-coverage \
    --test-coverage-include="$src" \
    --test-coverage-lines=80 \
    "$test_file"
}

run_cov "hooks/reminder.ts" "hooks/reminder.test.ts"
run_cov "hooks/schedule.ts" "hooks/schedule.test.ts"
run_cov "hooks/website.ts" "hooks/website.test.ts"
run_cov "hooks/completion.ts" "hooks/completion.test.ts"
