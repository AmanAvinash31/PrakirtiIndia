#!/bin/zsh
set -e
cd "$(dirname "$0")"
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
if ! command -v npm >/dev/null; then
  printf '%s\n' 'Install Node.js 22.13 or later to run Prakirti Bharat.'
  exit 1
fi
if [ ! -f node_modules/vite/bin/vite.js ]; then npm ci; fi
npm run dev -- --host 127.0.0.1 --port 5173 --open
