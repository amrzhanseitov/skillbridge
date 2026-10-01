#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
. scripts/use-node.sh
exec npm run dev -w frontend
