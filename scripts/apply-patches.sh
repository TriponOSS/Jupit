#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CHROMIUM_SRC="${ROOT_DIR}/.chromium/src"

if [[ ! -d "${CHROMIUM_SRC}/.git" ]]; then
  echo "Chromium source is missing. Run ./scripts/bootstrap.sh first." >&2
  exit 1
fi

shopt -s nullglob
patches=("${ROOT_DIR}"/patches/*.patch)

for patch in "${patches[@]}"; do
  if git -C "${CHROMIUM_SRC}" apply --reverse --check "${patch}" >/dev/null 2>&1; then
    continue
  fi

  git -C "${CHROMIUM_SRC}" apply --check "${patch}"
  git -C "${CHROMIUM_SRC}" apply "${patch}"
done
