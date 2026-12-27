#!/bin/bash
# Gera os apps de Windows e macOS, a partir de um Linux: `scripts/desktop.sh`, ou só um com `win` ou `mac`.
# No Ubuntu: apt install nsis 7zip xz-utils. Fora do apt:
#   NSIS7Z: pasta com o nsis7z.dll (x86-unicode), de github.com/electron-userland/electron-builder-binaries
#   RCODESIGN: o rcodesign, de github.com/indygreg/apple-platform-rs
set -e; R=$(cd "$(dirname "$0")/.." && pwd)
cd "$R/nucleo"; [ -d node_modules ] || npm ci; npm run tipos; npm run build
cd "$R/desktop"; [ -d node_modules ] || npm ci; node montar.js "$@"
