# Jupit architecture

Jupit is a **Chromium fork** with a React WebUI chrome. There is no Electron runtime.

## Layers

```
┌─────────────────────────────────────────────────────────┐
│  React WebUI (apps/chromium/webui)                      │
│  icon rail · bottom tab rail · toolbar · palette ·      │
│  split body · terminal pane · AjentPad session manager  │
├─────────────────────────────────────────────────────────┤
│  BrowserBridge (packages/browser-bridge)                │
│  chromium impl (chrome.send + CustomEvent replies)      │
│  mock impl (in-memory, for UI iteration)                │
├─────────────────────────────────────────────────────────┤
│  Chromium services                                      │
│  TabStripModel · WebContents · extensions · WebRequest  │
│  PTY host · agent session host · storage                │
├─────────────────────────────────────────────────────────┤
│  Full Chromium engine (forked, patched, shipped)        │
└─────────────────────────────────────────────────────────┘
```

## The bridge contract

The UI never calls Chromium APIs directly. `BrowserBridge` defines:

- **Tabs** — `listTabs`, `createTab`, `closeTab`, `activateTab`, `reorderTabs`
- **Navigation** — `navigate`, `goBack`, `goForward`, `reload`
- **Page context** — `getPageText`, `getSelection`, `screenshot`
- **Actions** — `act` (approval-gated by the caller)
- **AjentPad** — `listSessions`, `steer`, `approve`
- **Events** — `on(event, cb)`

### Chromium transport

`createChromiumBridge()` calls `chrome.send('jupit', method, id, ...args)`. The C++ WebUI host
dispatches the method through Mojo services and replies by firing a `jupit-bridge-reply`
CustomEvent on `window` with `{ id, result }` or `{ id, error }`. Unsolicited events arrive as
`jupit-bridge-event` CustomEvents with `{ event, payload }`.

The mock bridge implements the same interface in memory, so `pnpm dev` works without a
Chromium checkout.

## Tab model

Jupit tabs map onto Chromium's `TabStripModel` / `WebContents`. The bottom rail renders the
tab list. `terminal` and `agent` are first-class tab kinds, not special windows.

### Split view

A split is **one content body** with sections divided by a 1px line. Dragging a tab to an edge
drop zone mutates that body; it never spawns a new browser body or window. No nested cards.

## AjentPad

AjentPad is a tab, not a dock and not a chat box. It is a session control center:

- lists running Claude Code / Codex / T3 / MCP sessions with status, cwd, and elapsed time
- streams live output from the selected session
- accepts **steering input** that is sent into the running session
- renders **approval cards** for proposed actions; allow / deny / always-allow per agent

The browser-process session host owns the subprocesses and the approval gate; the WebUI only
renders and sends intent.

## Terminal tabs

Each terminal is its own tab. xterm.js renders in the WebUI; a native PTY service in the
browser process exposes the shell over Mojo. Closing a terminal with a live process asks for
confirmation.

## Build & patches

`scripts/bootstrap.sh` fetches Chromium, `scripts/apply-patches.sh` applies `patches/*.patch`,
`scripts/build.sh` builds `chrome` with branded GN args, and `scripts/run.sh` launches it.
See `patches/README.md` for the integration hooks.

## Development loop

```sh
./scripts/dev-webui.sh     # React WebUI + mock bridge
./scripts/build.sh         # full Chromium product build
```

Design tokens live in `packages/ui/src/tokens.css`; the static visual reference is
`design.html`.
