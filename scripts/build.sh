#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEPOT_TOOLS_DIR="${ROOT_DIR}/.depot_tools"
CHROMIUM_SRC="${ROOT_DIR}/.chromium/src"
OUT_DIR="${CHROMIUM_SRC}/out/Jupit"

if [[ ! -d "${CHROMIUM_SRC}/.git" ]]; then
  echo "Chromium source is missing. Run ./scripts/bootstrap.sh first." >&2
  exit 1
fi

if [[ ! -x "${DEPOT_TOOLS_DIR}/gn" || ! -x "${DEPOT_TOOLS_DIR}/autoninja" ]]; then
  echo "depot_tools is missing. Run ./scripts/bootstrap.sh first." >&2
  exit 1
fi

"${ROOT_DIR}/scripts/apply-patches.sh"

if [[ ! -f "${OUT_DIR}/args.gn" ]]; then
  mkdir -p "${OUT_DIR}"
  cat > "${OUT_DIR}/args.gn" <<'EOF'
is_debug = false
is_component_build = false
symbol_level = 0
EOF
fi

export PATH="${DEPOT_TOOLS_DIR}:${PATH}"
cd "${CHROMIUM_SRC}"
gn gen "${OUT_DIR}"
autoninja -C "${OUT_DIR}" chrome
