import type {
  ActionResult,
  AgentSession,
  BrowserBridge,
  BridgeEvent,
  Tab,
  TabId,
  TabInput,
} from './types'

const STARTING_TABS: TabInput[] = [
  { kind: 'web', title: 'Deployments — Acme Cloud', url: 'https://acme.test/deployments' },
  { kind: 'agent', title: 'AjentPad — Agent overview' },
  { kind: 'terminal', title: 'Terminal — acme/web', cwd: '~/acme/web' },
  { kind: 'web', title: 'localhost:3000', url: 'http://localhost:3000' },
]

const STARTING_SESSIONS: AgentSession[] = [
  {
    id: 'claude-auth',
    agent: 'Claude Code',
    title: 'Refactor auth middleware',
    cwd: '~/acme/web',
    status: 'Running',
    elapsed: '4m 12s',
    pendingAction: 'src/auth/middleware.ts · 3 hunks',
  },
  {
    id: 'codex-ci',
    agent: 'Codex',
    title: 'Fix failing CI on PR #318',
    cwd: '~/acme/web',
    status: 'Needs input',
    elapsed: '2m 03s',
  },
  {
    id: 't3-runbook',
    agent: 'T3',
    title: 'Draft rollback runbook',
    cwd: '~/docs',
    status: 'Running',
    elapsed: '11m 40s',
  },
]

/** In-memory bridge for UI development without a Chromium checkout. */
export function createMockBridge(): BrowserBridge {
  const tabs: Tab[] = STARTING_TABS.map((input, i) => ({
    id: `tab-${i + 1}`,
    ...input,
    active: i === 0,
  }))
  const sessions = [...STARTING_SESSIONS]
  const listeners = new Map<BridgeEvent, Set<(payload: unknown) => void>>()

  const emit = (event: BridgeEvent, payload: unknown) => {
    listeners.get(event)?.forEach((cb) => cb(payload))
  }
  const ok = <T>(value: T): Promise<T> => Promise.resolve(value)

  return {
    on(event, cb) {
      if (!listeners.has(event)) listeners.set(event, new Set())
      listeners.get(event)!.add(cb)
      return () => listeners.get(event)?.delete(cb)
    },

    listTabs: () => ok([...tabs]),
    createTab(input) {
      const id = `tab-${tabs.length + 1}-${Date.now()}`
      tabs.push({ id, ...input, active: false })
      emit('tab-created', id)
      return ok(id)
    },
    closeTab(id) {
      const i = tabs.findIndex((t) => t.id === id)
      if (i >= 0) {
        tabs.splice(i, 1)
        emit('tab-closed', id)
      }
      return ok(undefined)
    },
    activateTab(id) {
      tabs.forEach((t) => (t.active = t.id === id))
      return ok(undefined)
    },
    reorderTabs(ids) {
      const order = new Map(ids.map((id, i) => [id, i]))
      tabs.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
      return ok(undefined)
    },

    navigate(id, url) {
      const tab = tabs.find((t) => t.id === id)
      if (tab) {
        tab.url = url
        emit('navigation', { id, url })
      }
      return ok(undefined)
    },
    goBack: () => ok(undefined),
    goForward: () => ok(undefined),
    reload: () => ok(undefined),

    getPageText: () => ok(''),
    getSelection: () => ok(''),
    screenshot: () => ok(''),
    act: () => ok<ActionResult>({ ok: true }),

    listSessions: () => ok([...sessions]),
    steer(sessionId, direction) {
      emit('session-output', { sessionId, line: `› ${direction}` })
      return ok(undefined)
    },
    approve: () => ok(undefined),
  }
}
