# Chromium patches

Jupit is a Chromium fork. Every product change to the Chromium source tree is tracked here as
a patch so it survives re-syncs.

## Workflow

Make changes in `.chromium/src`, then generate a patch:

```sh
git -C .chromium/src diff --binary > patches/0001-jupit-webui.patch
```

`bootstrap.sh` and `build.sh` call `scripts/apply-patches.sh`, which applies patches in
filename order and skips ones already applied. Re-regenerate a patch after touching upstream.

Do **not** commit a patch that does not apply cleanly — `build.sh` will fail.

## Current patches

- `0001-jupit-webui-host.patch` — registers `chrome://jupit/`, adds the `JupitUI` controller,
  a `jupit` WebUI message handler for the `BrowserBridge` protocol, and the required BUILD.gn
  dependencies. Generated against a `refs/heads/main` snapshot fetched 2026-11-28. Regenerate
  after `gclient sync` moves Chromium.
- `0002-jupit-bridge-tabs.patch` — `tabs.list` / `tabs.activate` / `tabs.close` against `TabStripModel`.
- `0003-jupit-bridge-mojom.patch` — declares the `jupit.mojom` interface mirroring `BrowserBridge`.
- `0004-jupit-pty-host.patch` — adds `JupitPtyHost` with `Start` / `Write` / `Resize` / `Stop`.
  Real pseudo-terminal allocation is explicitly marked TODO.
- `0005-jupit-set-pinned.patch` — adds `SetPinned` to the Mojo bridge contract.

All patches are verified by `pnpm test` against pinned upstream fixtures.

## Integration points (planned patches)

The WebUI chrome needs these hooks in the fork. Each becomes its own numbered patch:

1. **WebUI host** — register `chrome://jupit/` in `chrome/browser/ui/webui/`; add the WebUI
   resource bundle pointing at `apps/chromium/webui/dist`.
2. **Bridge messages** — handle `chrome.send` messages named in
   `packages/browser-bridge/src/chromium.ts`, reply by firing a `jupit-bridge-reply`
   CustomEvent with the same message id, and emit `jupit-bridge-event` CustomEvents.
3. **Tab model** — bind the bottom rail to `TabStripModel` / `WebContents`; add the
   `terminal` and `agent` tab types.
4. **Split body** — mutate one `WebContents` container with a 1px divider; drag-to-split must
   never create a new window or a nested browser surface.
5. **Terminal host** — native PTY service exposed over Mojo; xterm.js pane renders in the WebUI.
6. **AjentPad session host** — browser-process host for Claude / Codex / T3 / MCP sessions;
   streams output, accepts steering input, gates approvals.
7. **Branding** — product name, icons, strings, and GN args for the Jupit build.
8. **Extensions & DRM** — keep Chrome Web Store and Widevine enabled; verify both.

## Rules

- One concern per patch, named `NNNN-short-name.patch`.
- No generated build outputs in patches.
- Rebase patches after `gclient sync` upgrades Chromium.
