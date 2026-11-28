# Jupit

**Jupit by TriponOSS** — a lightweight, keyboard-first browser for power users and agentic
work. Full Chromium engine, custom React WebUI chrome, no Electron.

Neutral Dark · rounded-md/lg · Apache-2.0 · Linux first.

## What it is

Jupit is a **Chromium fork**. It keeps Chromium's engine, extension system, and Widevine DRM,
and replaces the browser chrome with a React WebUI:

- **Bottom tab rail** (tmux/VS Code style) with rounded neutral tabs
- **52px icon rail** for spaces and tools
- **One content body** — split sections are divided by a 1px line, never separate windows
- **Terminal tabs** — each terminal is a tab; drag to split inside the same body
- **AjentPad** — a tab that is a control center for running Claude Code / Codex / T3 / MCP
  sessions: live output, steering input, and approval-gated actions
- Command palette, notes, clipboard history, adblock, profiles/containers
- Adaptive density, compact by default

There is **no Electron runtime** in the product. Electron is not used anywhere in this repo.

## Layout

```
scripts/bootstrap.sh   fetch Chromium + depot_tools
scripts/build.sh       generate GN args and build chrome
scripts/run.sh         launch the built browser
scripts/dev-webui.sh   run the React WebUI alone against a mock bridge
patches/               Jupit customizations to Chromium, versioned as patches
apps/chromium/webui/   React WebUI chrome (ships inside the fork)
packages/browser-bridge/  engine contract + Chromium/Mock implementations
packages/ui/           design tokens
docs/                  architecture and design references
design.html            static visual reference (no runtime dependency)
```

## Get started

### Product build (Chromium fork)

Requirements: Linux or macOS, Git, Python 3, ~100 GB disk, Chromium build deps.

```sh
./scripts/bootstrap.sh
./scripts/build.sh
./scripts/run.sh
```

`build.sh` writes `.chromium/src/out/Jupit/args.gn` on first use. It enables
`is_official_build`, `proprietary_codecs`, `ffmpeg_branding = "Chrome"` and `enable_widevine`
so Chrome Web Store extensions and DRM playback work. Edit that file to tune the build.

`scripts/run.sh` forwards arguments to the built browser. To point the fork at a locally built
WebUI bundle during development:

```sh
./scripts/run.sh --jupit-webui-dist="$(pwd)/apps/chromium/webui/dist"
```

For release builds, replace the disk-serving request filter in `JupitUI` with grit resources.

### UI iteration (no Chromium build)

```sh
./scripts/dev-webui.sh
```

Runs the React WebUI with a mock `BrowserBridge`. The same components mount in the fork.

## Architecture

The React chrome never talks to Chromium directly. Every call goes through `BrowserBridge`:

```
React WebUI  →  BrowserBridge  →  chrome.send / Mojo  →  Chromium services
```

- `packages/browser-bridge/src/chromium.ts` — shipped implementation
- `packages/browser-bridge/src/mock.ts` — UI development implementation

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and [`design.html`](design.html).

## Patches

Keep Jupit-specific Chromium changes as patches in `patches/`. Make changes in
`.chromium/src`, then:

```sh
git -C .chromium/src diff --binary > patches/0001-jupit-change.patch
```

`bootstrap.sh` and `build.sh` apply patches in filename order; already-applied patches are
skipped. See [`patches/README.md`](patches/README.md) for the integration points.

## License

Apache-2.0. Copyright TriponOSS.
