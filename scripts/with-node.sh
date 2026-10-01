#!/usr/bin/env bash
# Runs a command on the project's Node version (see use-node.sh), so `npm run …` works from a shell on an older Node.
# Usage: bash scripts/with-node.sh <command> [args...]
set -euo pipefail
cd "$(dirname "$0")/.."
. scripts/use-node.sh
exec "$@"
