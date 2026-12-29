#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="${PROJECT_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)}"
OPENCODE_WEB_DIR="${OPENCODE_WEB_DIR:?OPENCODE_WEB_DIR must point to the worker metadata directory}"
PORT="${PORT:-3000}"
cd "$PROJECT_DIR"

run() { /usr/bin/time -p "$@"; }

# Install only when the static project actually declares package dependencies.
if [[ -f package.json ]] && run node -e 'const p=require("./package.json");process.exit(Object.keys({...p.dependencies,...p.devDependencies}).length?0:1)'; then
  if [[ -f package-lock.json ]]; then
    run npm ci --no-audit --no-fund
  else
    run npm install --no-audit --no-fund
  fi
fi

STATIC_DIR="$PROJECT_DIR/public"
if [[ -f package.json ]] && run node -e 'process.exit(require("./package.json").scripts?.build?0:1)'; then
  run npm run build
  STATIC_DIR="$PROJECT_DIR/dist"
fi
[[ -f "$STATIC_DIR/index.html" ]] || { echo "Static output is missing index.html: $STATIC_DIR" >&2; exit 1; }
STATIC_DIR="$(cd "$STATIC_DIR" && pwd -P)"
[[ "$STATIC_DIR" == "$PROJECT_DIR"/* ]] || { echo "Static output must remain inside $PROJECT_DIR" >&2; exit 1; }

run mkdir -p "$OPENCODE_WEB_DIR"
run node -e 'const fs=require("node:fs");const path=require("node:path");const project=process.argv[1],directory=process.argv[2],output=process.argv[3];fs.writeFileSync(output,JSON.stringify({project,directory})+"\n")' "$PROJECT_DIR" "$STATIC_DIR" "$OPENCODE_WEB_DIR/deployment-output.json"

cd "$STATIC_DIR"
echo "Serving $STATIC_DIR on 0.0.0.0:$PORT"
run python3 -m http.server "$PORT" --bind 0.0.0.0
