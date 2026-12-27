#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

: "${CAPTURE_URL:?Set CAPTURE_URL}" "${CAPTURE_DIR:?Set CAPTURE_DIR}"
export CAPTURE_READY_SELECTOR="canvas, #game canvas"
export CAPTURE_AUTO_START="false"
export CAPTURE_STRICT="1"

/usr/bin/time -p node "${RUNTIME_DIR:?}/scripts/default-capture.mjs"
