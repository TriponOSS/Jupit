export type TabId = string
export type TabKind = 'web' | 'terminal' | 'notes' | 'agent'

export interface TabInput {
  kind: TabKind
  title: string
  url?: string
  cwd?: string
  sessionId?: string
}

export interface Tab {
  id: TabId
  kind: TabKind
  title: string
  url?: string
  cwd?: string
  sessionId?: string
  active: boolean
  pinned?: boolean
}

export type PageAction =
  | { kind: 'click'; selector: string }
  | { kind: 'type'; selector: string; text: string }
  | { kind: 'scroll'; dy: number }
  | { kind: 'navigate'; url: string }

export interface ActionResult {
  ok: boolean
  detail?: string
}

export type BridgeEvent =
  | 'tab-created'
  | 'tab-updated'
  | 'tab-closed'
  | 'navigation'
  | 'crashed'
  | 'session-output'

export interface AgentSession {
  id: string
  agent: 'Claude Code' | 'Codex' | 'T3' | 'MCP'
  title: string
  cwd: string
  status: 'Running' | 'Needs input' | 'Paused' | 'Done'
  elapsed: string
  pendingAction?: string
}

export interface BridgeEvents {
  on(event: BridgeEvent, cb: (payload: unknown) => void): () => void
}

/**
 * The only contract the React chrome is allowed to talk to.
 * Implemented by the Chromium WebUI host in the fork; a mock implementation
 * exists for local UI iteration.
 */
export interface BrowserBridge extends BridgeEvents {
  // tabs
  listTabs(): Promise<Tab[]>
  createTab(input: TabInput): Promise<TabId>
  closeTab(id: TabId): Promise<void>
  activateTab(id: TabId): Promise<void>
  reorderTabs(ids: TabId[]): Promise<void>
  setPinned(id: TabId, pinned: boolean): Promise<void>

  // navigation
  navigate(id: TabId, url: string): Promise<void>
  goBack(id: TabId): Promise<void>
  goForward(id: TabId): Promise<void>
  reload(id: TabId): Promise<void>

  // page context
  getPageText(id: TabId): Promise<string>
  getSelection(id: TabId): Promise<string>
  screenshot(id: TabId): Promise<string>

  // agent actions (approval-gated by the caller)
  act(id: TabId, action: PageAction): Promise<ActionResult>

  // AjentPad: steer existing agent sessions
  listSessions(): Promise<AgentSession[]>
  steer(sessionId: string, direction: string): Promise<void>
  approve(sessionId: string, actionId: string, allow: boolean): Promise<void>
}
