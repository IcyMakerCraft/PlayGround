#!/usr/bin/env bash
set -uo pipefail

: "${CAPTURE_URL:?Set CAPTURE_URL to the preview URL}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR for screenshots}"

PROJECT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
cd "$PROJECT_DIR"

/usr/bin/time -p mkdir -p "$CAPTURE_DIR" || exit 1

RUNTIME_DIR="${RUNTIME_DIR:-/home/runner/work/_temp/omgithub-runtime}"
export CAPTURE_URL CAPTURE_DIR RUNTIME_DIR

/usr/bin/time -p node "$RUNTIME_DIR/scripts/default-capture.mjs"
status=$?

if [[ $status -ne 0 ]]; then
  # The runtime capture marks browser/navigation failures with 75.
  # Script/configuration defects and missing rendering outputs remain 1.
  [[ $status -eq 75 ]] && exit 75
  exit 1
fi

if [[ ! -s "$CAPTURE_DIR/final-desktop.png" || ! -s "$CAPTURE_DIR/final-mobile.png" ]]; then
  echo 'Capture completed without both final screenshots.' >&2
  exit 1
fi

exit 0
