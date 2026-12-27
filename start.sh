#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

PORT="${PORT:-3000}"
PROJECT_DIR="$(pwd -P)"
OUT="${PROJECT_DIR}/dist"
mkdir -p "$OUT"
cp -f index.html "$OUT/index.html"

mkdir -p "${OPENCODE_WEB_DIR:-/home/runner/work/_temp/omgithub-web}"
printf '{"project":"%s","directory":"%s"}\n' "$PROJECT_DIR" "$OUT" > "${OPENCODE_WEB_DIR:-/home/runner/work/_temp/omgithub-web}/deployment-output.json"

exec /usr/bin/time -p python3 -m http.server "$PORT" --directory "$OUT" --bind 0.0.0.0
