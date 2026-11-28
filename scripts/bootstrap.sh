#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEPOT_TOOLS_DIR="${ROOT_DIR}/.depot_tools"
CHROMIUM_DIR="${ROOT_DIR}/.chromium"

if [[ "$(uname -s)" != "Linux" && "$(uname -s)" != "Darwin" ]]; then
  echo "Chromium bootstrap is supported on Linux and macOS only." >&2
  exit 1
fi

if ! command -v git >/dev/null 2>&1 || ! command -v python3 >/dev/null 2>&1; then
  echo "Git and Python 3 are required. See the Chromium build instructions." >&2
  exit 1
fi

if [[ ! -d "${DEPOT_TOOLS_DIR}/.git" ]]; then
  git clone https://chromium.googlesource.com/chromium/tools/depot_tools.git "${DEPOT_TOOLS_DIR}"
fi

export PATH="${DEPOT_TOOLS_DIR}:${PATH}"
mkdir -p "${CHROMIUM_DIR}"

if [[ ! -d "${CHROMIUM_DIR}/src/.git" ]]; then
  cd "${CHROMIUM_DIR}"
  fetch --nohooks chromium
fi

cd "${CHROMIUM_DIR}/src"
gclient sync
"${ROOT_DIR}/scripts/apply-patches.sh"
