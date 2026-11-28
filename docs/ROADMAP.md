# Jupit — Roadmap

> **Jupit by TriponOSS** — a lightweight, keyboard-first, agentic Chromium browser for power users.
> Neutral Dark theme · rounded-md / rounded-lg · Linux first · Apache-2.0.

- **Status:** WebUI chrome complete (tabs, split, AjentPad, notes, clipboard, adblock, settings, spaces) · Chromium WebUI host patches 0001–0002 applied cleanly · fork build pending
- **Owner:** TriponOSS (`github.com/TriponOSS/Jupit`)
- **Repo today:** Chromium fork scaffold only (`scripts/bootstrap|build|run`, `patches/`)
- **This document:** source of truth for scope, sequencing, and acceptance criteria

---

## 1. Vision

A browser that gets out of the way and gets work done. Not a tab graveyard — a workspace:
spaces for contexts, a terminal next to the page, a command palette instead of menus, and an
agent that can actually operate the page with your approval.

### Principles

1. **Keyboard first.** Every action reachable without a mouse.
2. **One surface, many tools.** Web, terminal, notes, AI live in the same shell.
3. **Agentic, not autonomous-by-default.** The agent proposes; you approve; it acts.
4. **Fast and quiet.** Compact density, short animations, no chrome bloat.
5. **Engine-agnostic UI.** The shell is written once and survives the engine swap.
6. **Open and local.** Apache-2.0, BYO keys, local storage, no lock-in.

### Target user

Developers, technical founders, researchers, and operators who live in a browser all day,
use a terminal constantly, and want AI embedded in their workflow rather than bolted on.

---

## 2. Locked decisions

| Decision | Choice | Rationale |
|---|---|---|
| Foundation | **Full Chromium fork (committed product target)** | Extensions, Widevine DRM, Chrome-grade performance are non-negotiable |
| UI iteration | Vite dev server + mock `BrowserBridge` | Iterate without a Chromium build; the same React bundle ships in the fork |
| Engine strategy | Chromium fork + React WebUI chrome (not CEF) | CEF cannot deliver Chrome extensions or DRM; fork is the only full path |
| Agentic scope | **AjentPad** = session control center for running Claude / Codex / T3 agents | Steering existing sessions, not a chat box; approvals and live output |
| Layout | Bottom tab rail + 52px icon rail + one content body | tmux/VS Code feel; split sections inside one body, never separate bodies |
| Platforms | Linux first → macOS → Windows | Matches dev container; validate the hard platform first |
| Pace | Solo, WebUI chrome in ~4–6 weeks; Chromium core in months 2–4 | UI iterates early; full Chromium is the real release |
| AI backend | **Provider abstraction now; default decided later** | BYOK-capable, local (Ollama) option preserved |
| License | **Apache-2.0** | Patent grant, OSS-friendly, Chromium-compatible |
| Theme | Neutral Dark, rounded-md / lg, darker surfaces, no gradients | Brand baseline |

---

## 3. Architecture

### The one rule

The UI never talks to the engine directly. Everything goes through `BrowserBridge`.
This is what makes the staged engine swap possible and is the single most important
abstraction in the codebase.

```ts
// packages/browser-bridge/src/types.ts
export type TabId = string
export type PageAction =
  | { kind: 'click'; selector: string }
  | { kind: 'type'; selector: string; text: string }
  | { kind: 'scroll'; dy: number }
  | { kind: 'navigate'; url: string }

export interface BrowserBridge {
  createTab(input: TabInput): Promise<TabId>
  closeTab(id: TabId): Promise<void>
  activateTab(id: TabId): Promise<void>
  reorderTabs(ids: TabId[]): Promise<void>

  navigate(id: TabId, url: string): Promise<void>
  goBack(id: TabId): Promise<void>
  goForward(id: TabId): Promise<void>
  reload(id: TabId): Promise<void>

  getPageText(id: TabId): Promise<string>
  getSelection(id: TabId): Promise<string>
  screenshot(id: TabId): Promise<string> // data URL
  act(id: TabId, action: PageAction): Promise<ActionResult>

  on(event: BridgeEvent, cb: (payload: unknown) => void): () => void
}
```

- **UI iteration implementation:** Vite dev server + mock `BrowserBridge`; no checkout needed.
- **Shipped implementation:** Chromium fork with a **React WebUI chrome**. `BrowserBridge` is
  implemented with WebUI message handlers (`chrome.send`) and Mojo services in the browser
  process. Same interface, real Chrome engine underneath.
- **CEF is explicitly out** — it cannot provide Chrome Web Store extensions or Widevine DRM.

### Layers

```
┌─────────────────────────────────────────────────────────┐
│  React WebUI chrome (packages/ui + apps/chromium/webui) │
│  icon rail · bottom tab rail · toolbar · palette ·       │
│  AjentPad session manager · terminal panes · notes      │
├─────────────────────────────────────────────────────────┤
│  BrowserBridge  (packages/browser-bridge)               │
│  WebUI ↔ Mojo services in the browser process            │
├─────────────────────────────────────────────────────────┤
│  Chromium services                                       │
│  TabStripModel · WebContents · extensions · WebRequest  │
│  PTY host · agent session host · adblock · storage       │
├─────────────────────────────────────────────────────────┤
│  Full Chromium engine (forked, patched, shipped)        │
└─────────────────────────────────────────────────────────┘
```

### Services

| Service | Tech | Notes |
|---|---|---|
| Terminal | `xterm.js` WebUI + native PTY host in the browser process | One PTY per terminal tab; Mojo stream to the pane |
| AjentPad | Agent session host (Claude / Codex / T3 / MCP stdio) | Lists live sessions, streams output, accepts steering input, gates approvals |
| AI | Provider interface (`openai` / `anthropic` / `ollama`) | BYOK, keys in OS keychain; used by agent tools, not a chat box |
| MCP | `@modelcontextprotocol/sdk`, stdio transport | External tools registered per profile |
| Storage | SQLite via Chromium | history, sessions, spaces, notes, clipboard, audit log |
| Adblock | Chromium `WebRequest` + filter engine | Full extension API available in the fork |
| Updates | Chromium update layer / GitHub Releases | Own update channel for the branded build |

### Full Chromium integration (the shipped product)

This is not a wrapper around Chrome. Jupit is a **fork** that replaces Chrome's browser
chrome with a React WebUI while keeping Chromium's engine intact.

1. **Fork baseline** — keep `scripts/bootstrap.sh` / `build.sh`; add branded GN args,
   product strings, icons, and the patch set in `patches/`.
2. **WebUI chrome** — add a WebUI host for the browser surface; mount the React bundle;
   wire `chrome.send` handlers to `BrowserBridge` methods.
3. **Tab model** — map Jupit tabs onto `TabStripModel` / `WebContents`. The bottom rail
   renders the tab list; each terminal is its own tab type; drag-to-split mutates one content
   body, never spawns a new window.
4. **Extensions** — full Chrome Web Store support, MV3, extension permissions UI, and
   per-profile isolation via Chromium's normal extension machinery.
5. **DRM & codecs** — ship Widevine + proprietary codec flags; verify Netflix/Spotify.
6. **AjentPad services** — browser-process host for Claude / Codex / T3 / MCP sessions;
   WebUI session list, live output stream, steering input, and approval cards.
7. **Terminal host** — native PTY service behind Mojo; xterm.js pane in the same body.
8. **Product surfaces** — command palette, notes, clipboard history, adblock, profiles,
   split view, and the neutral-dark theme are the same React bundle, mounted in the WebUI.
9. **Packaging** — branded Linux binaries (AppImage + .deb), then macOS / Windows.

**Acceptance:** Chrome Web Store extensions install and run · DRM video plays · the bottom
tab rail, icon rail, AjentPad, terminal tabs, and split view all work in the fork · no
The React chrome is a Chromium WebUI, not a desktop-app wrapper.

---

## 4. Repo layout (additive to the current scaffold)

```
apps/
  shell/                 # reserved for future native helpers
  chromium/              # Chromium fork WebUI host + patches (the shipped product)
packages/
  ui/                    # design tokens + components
  browser-bridge/        # interface + chromium impl + mock impl
  terminal/              # xterm.js + node-pty glue
  agent/                 # provider abstraction, tool layer, MCP client
  adblock/               # filter engine wrapper
  shared/                # types, zustand store, IPC contracts
docs/
  ROADMAP.md  ARCHITECTURE.md  DESIGN.md
patches/                 # existing Chromium patch workflow — keep
scripts/                 # existing bootstrap/build/run + new dev.sh
```

- Monorepo with **pnpm workspaces**.
- **Vite + React + TypeScript**, Zustand for state, SQLite for persistence.
- `scripts/dev-webui.sh` runs the WebUI with the mock bridge; `scripts/build.sh` builds the fork.

---

## 5. Design system — Neutral Dark

| Token | Value |
|---|---|
| `bg` | `#0E0F11` |
| `surface` | `#16181B` |
| `elevated` | `#1D2024` |
| `border` | `#2A2E33` |
| `border-strong` | `#3A3F46` |
| `text` | `#E6E8EA` |
| `muted` | `#9BA1A8` |
| `faint` | `#6B7178` |
| `accent` | `#6E9FFF` |
| `danger` | `#E5686B` |
| `radius-sm` | `6px` |
| `radius-md` | `8px` |
| `radius-lg` | `12px` |
| `space` | 4 / 8 / 12 / 16 / 24 |
| `font-ui` | Inter, 12 / 13 / 14 |
| `font-mono` | JetBrains Mono |
| `row-height` | 28–32px (compact) |
| `motion` | 120–160ms ease-out |

**Components (`packages/ui`):** Button, IconButton, Input, Kbd, Tooltip, Tab, TabGroup,
Sidebar, SplitPane, Panel, Dialog, Toast, CommandMenu, EmptyState.

**Rules:** one accent only; borders over shadows; no gradients; no animation longer than 160ms.

---

## 6. Phase 1 — WebUI chrome (weeks 1–6)

### M0 · Foundation (week 1) — DONE

- [x] pnpm monorepo, TypeScript strict
- [x] `BrowserBridge` interface + Chromium and mock implementations
- [x] Design tokens + Vite WebUI app
- [x] Icon rail, bottom tab rail, toolbar, one content body
- [x] `scripts/dev-webui.sh` for UI iteration without a Chromium checkout

**Done when:** the WebUI renders against the mock bridge with zero runtime errors. *(verified)*

### M1 · Navigation shell (week 2)

- [ ] Bind tabs to `TabStripModel` / `WebContents` in the fork
- [ ] **Spaces/workspaces**: per-profile containers; session restore (SQLite)
- [ ] Omnibox: URL vs search detection, history + open-tab suggestions
- [x] **Command palette** (`Ctrl/Cmd-K`): fuzzy search over actions, tabs, spaces, history
- [x] Central keybind registry + shortcuts sheet

**Done when:** a full day of browsing works without touching a menu.

### M2 · Terminal + split view (week 3)

- [ ] Tab kind union: `web | terminal | notes | agent`
- [x] **Terminal tabs**: each terminal is its own tab; native PTY host + xterm.js *(UI done, PTY pending)*
- [x] **Split view**: drag a tab onto the body; draggable divider; one body, 1px divider
- [ ] Pane focus model + keyboard pane navigation

**Done when:** a terminal and a page run side by side and survive restart.

### M3 · Productivity suite (week 4)

- [x] **Notes**: first-class notes tab with title/body editor
- [x] **Clipboard history**: rail popover with paste-back
- [x] **Spaces/containers**: switchable spaces in the rail *(Chromium profile isolation pending)*
- [x] **Ad/tracker blocking**: omnibox shield popover, per-site toggle, counter *(WebRequest engine pending)*

**Done when:** all four are usable end-to-end at MVP fidelity.

### M4 · AjentPad v1 (week 5)

- [x] Session list for running **Claude Code / Codex / T3 / MCP** sessions, grouped by status
- [x] Per-session detail: live output stream, cwd, elapsed time, status
- [x] **Steering input** that sends direction into a running session
- [x] **Approval cards** for actions agents propose; allow / deny / always-allow per agent
- [ ] Session-scoped history and audit log
- [ ] Optional tool layer: navigate / click / type / extract, gated by approvals

**Done when:** you can open AjentPad, pick a running Claude session, steer it, and approve
a proposed patch without leaving the browser. *(UI prototype verified; fork wiring pending)*

### M5 · Release (week 6)

- [x] Settings (density, adblock, provider, updates)
- [ ] Onboarding + first-run import prompt
- [ ] Crash handling + logging
- [ ] Chromium update channel wired to GitHub Releases
- [ ] Branded Linux packages (AppImage + `.deb`)
- [x] `typecheck` + production `build` verified locally; CI pending
- [x] `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, updated README

**Done when:** a stranger can download, install, and browse on Linux.

### MVP feature matrix (all 8 features, MVP fidelity)

| # | Feature | v0.1 fidelity |
|---|---|---|
| 1 | Vertical tabs + spaces | Reorder, groups, restore |
| 2 | Command palette + keybinds | Fuzzy, action registry, shortcuts sheet |
| 3 | Terminal tabs | Each terminal is a tab; real PTY; drag-to-split |
| 4 | Split view / tiling | 2 sections inside one body; grid later |
| 5 | AjentPad | Session manager for Claude/Codex/T3, steering + approvals |
| 6 | Notes + clipboard history | Per-page + global, searchable |
| 7 | Ad/tracker blocking | List-based, per-site toggle |
| 8 | Profiles / containers | Partition per space/profile |

---

## 7. Phase 2 — Jupit Core (months 2–4)

Goal: **daily-driver credibility** — extensions, DRM, and Chrome-grade performance.

- [ ] Fork Chromium and add branded GN args, product strings, icons, patch set
- [ ] Implement `BrowserBridge` with WebUI message handlers + Mojo services
- [ ] Port the React shell unchanged into the WebUI chrome
- [ ] Map tabs onto `TabStripModel` / `WebContents`; terminal tabs and drag-to-split
- [ ] Chrome Web Store extension support + MV3 permissions UI
- [ ] Widevine DRM and proprietary codecs (Netflix/Spotify)
- [ ] Port AjentPad session host: Claude / Codex / T3 / MCP, live output, steering, approvals
- [ ] Native PTY host for terminal tabs
- [ ] Tab discard / memory budget / startup perf
- [ ] Wire storage and sessions into the fork

**Exit criteria:** Jupit installs Chrome extensions, plays DRM video, and runs the full
custom shell — bottom tab rail, icon rail, AjentPad, terminal tabs, split view, palette —
inside the fork, with no wrapper runtime in the release.

---

## 8. Phase 3 — Agentic v2 (months 4–6)

- [ ] Task planner: multi-step, multi-tab objectives
- [ ] Autonomous execution with a permission model (per-site, per-tool, per-task)
- [ ] Scheduled/recurring tasks
- [ ] MCP server registry + per-profile tool scopes
- [ ] Audit log: every action, screenshot, and approval, replayable
- [ ] Agent memory scoped to spaces

**Exit criteria:** "Research these five tabs, extract the pricing, and write a note" completes
unattended after one approval, with a full audit trail.

---

## 9. Phase 4 — Reach (months 6+)

- [ ] macOS build + notarization
- [ ] Windows build + signing
- [ ] Sync: spaces, notes, settings (E2E-encrypted)
- [ ] Extension marketplace surface
- [ ] Performance and accessibility hardening
- [ ] Public beta + contributor docs

---

## 10. Risks & mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Hybrid + all features + solo is over-scoped | Slips v0.1 | Staged plan; bridge abstraction; cut polish, never scope of the bridge |
| Chromium fork build cost (100 GB+, hours) | Slows iteration | Vite + mock bridge for UI work; fork builds only for release |
| Chromium fork build cost (100 GB+, hours) | Blocks progress | Never block v0.1; spike only after release |
| Agent acts destructively | Trust loss | Approval gate, per-tool scopes, audit log, no silent credential use |
| Solo bandwidth | Burnout | Weekly milestone gates; ship M0–M3 even if M4–M5 slip |
| Linux-only first | Narrow audience | Abstract platform APIs from day one |

---

## 11. Open decisions

1. **Default AI provider** — BYOK-only vs. local-first (Ollama) vs. hosted proxy. Deferred.
2. **WebUI coverage** — confirm a React WebUI chrome can host every surface (tabs, terminal, AjentPad, extensions UI) without Views fallback.
3. **Branding** — logo, wordmark, icon set, accent verification.
4. **Telemetry** — none by default; opt-in crash reports only? Decide before release.
5. **Extension strategy** — Web Store in the fork, or a curated Jupit store later.

---

## 12. Definition of done (v0.1)

- Installs from an AppImage and a `.deb` on a clean Linux machine
- Opens, browses, and restores a session with spaces
- Terminal, split view, notes, clipboard, adblock, and profiles all work
- AjentPad lists running agent sessions and steers one with an approval step
- No blocking crashes in a one-hour session
- README documents that Jupit is a full Chromium fork with a React WebUI chrome

### Non-goals for v0.1

- Chrome Web Store extensions
- DRM playback
- macOS / Windows builds
- Autonomous (unapproved) agent tasks
- Sync
- Mobile

---

*Last updated: planning session, Nov 2026.*
