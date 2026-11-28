#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BROWSER="${ROOT_DIR}/.chromium/src/out/Jupit/chrome"

if [[ ! -x "${BROWSER}" ]]; then
  echo "Jupit has not been built. Run ./scripts/build.sh first." >&2
  exit 1
fi

exec "${BROWSER}" "$@"
