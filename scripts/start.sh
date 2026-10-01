#!/usr/bin/env bash
# One command to run SkillBridge locally: installs deps, prepares the database, starts API + web.
set -euo pipefail
cd "$(dirname "$0")/.."
. scripts/use-node.sh
[ -d node_modules ] || npm install
npm run db:setup
echo ""
echo "  SkillBridge →  http://localhost:5173   (API: http://localhost:4000)"
echo ""
exec npm run dev
