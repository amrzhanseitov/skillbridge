#!/usr/bin/env bash
# Sourced by the other scripts: switch to the Node version from .nvmrc (22.22.x) when nvm is available.
if [ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]; then
  # shellcheck disable=SC1091
  . "${NVM_DIR:-$HOME/.nvm}/nvm.sh" >/dev/null 2>&1
  nvm use >/dev/null 2>&1 || nvm install >/dev/null
fi
node -e 'const [a,b]=process.versions.node.split(".").map(Number); if (a<22||(a===22&&b<22)) { console.error("SkillBridge needs Node >= 22.22 (found "+process.version+"). Install it with: nvm install 22.22.2"); process.exit(1); }'
