#!/usr/bin/env bash
set -euo pipefail

# Fast UI iteration without a Chromium checkout.
# The WebUI runs against the mock BrowserBridge; the shipped build mounts this
# same React bundle inside the Chromium fork's WebUI host.
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

cd "${ROOT_DIR}"
pnpm install
exec pnpm --filter @jupit/webui dev
