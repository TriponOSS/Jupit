# Jupit

Jupit is a starter repository for building and customizing a Chromium-based
desktop browser. The Chromium source tree and build outputs are kept outside the
repository's Git history; this repository contains the bootstrap and build
workflow.

## Requirements

- Linux or macOS
- Git, Python 3, and the platform build dependencies listed in the
  [Chromium build instructions](https://www.chromium.org/developers/how-tos/get-the-code/)
- Enough disk space for a Chromium checkout and build (at least 100 GB
  recommended)

## Get started

From the repository root, run:

```sh
./scripts/bootstrap.sh
./scripts/build.sh
./scripts/run.sh
```

The first command downloads Chromium's `depot_tools`, checks out Chromium into
`.chromium/src`, and synchronizes its dependencies. The build script generates
`.chromium/src/out/Jupit/args.gn` on first use and builds the `chrome` target.
Edit that file to adjust GN build arguments; rerun `./scripts/build.sh` to
regenerate and build. The run script forwards any arguments to the browser.

The build is an unbranded Chromium baseline, not a Google Chrome build. Keep
Jupit-specific changes as patches in `patches/`; see
[`patches/README.md`](patches/README.md). Neither downloaded source nor
generated files are committed to this repository.

## Layout

- `scripts/bootstrap.sh` — fetch Chromium and synchronize dependencies
- `scripts/apply-patches.sh` — apply checked-in Jupit changes
- `scripts/build.sh` — generate GN files and build the browser
- `scripts/run.sh` — launch the built browser
- `patches/` — versioned Jupit customizations to Chromium
- `.chromium/src` — local Chromium checkout (ignored by Git)
