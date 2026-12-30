#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
cd "$PROJECT_DIR"

PORT="${PORT:-3000}"
DIST_DIR="$PROJECT_DIR/dist"
WEB_DIR="${OPENCODE_WEB_DIR:-/home/runner/work/_temp/omgithub-web}"

/usr/bin/time -p mkdir -p "$DIST_DIR" "$WEB_DIR"

# This app is a dependency-free static build with an adjacent Node API server.
# Refresh dist from the source files while keeping every build artifact in-project.
/usr/bin/time -p rm -rf "$DIST_DIR"
/usr/bin/time -p mkdir -p "$DIST_DIR"
/usr/bin/time -p cp index.html "$DIST_DIR/index.html"
/usr/bin/time -p cp server.mjs "$DIST_DIR/server.mjs"

/usr/bin/time -p python3 - <<'PY'
import json
import os

project = '/home/runner/work/PlayGround/PlayGround'
directory = os.path.join(project, 'dist')
web_dir = os.environ.get('OPENCODE_WEB_DIR', '/home/runner/work/_temp/omgithub-web')
os.makedirs(web_dir, exist_ok=True)
with open(os.path.join(web_dir, 'deployment-output.json'), 'w', encoding='utf-8') as f:
    json.dump({'project': project, 'directory': directory}, f)
PY

export PORT
exec /usr/bin/time -p node server.mjs
