import type {
  ActionResult,
  AgentSession,
  BrowserBridge,
  BridgeEvent,
  Tab,
  TabId,
  TabInput,
} from './types'

/** In-memory bridge for UI development without a Chromium checkout.
 *  Starts from real local state only: one blank tab, no agent sessions. */
export function createMockBridge(): BrowserBridge {
  const tabs: Tab[] = [
    { id: 'tab-1', kind: 'web', title: 'New Tab', url: 'about:blank', active: true, pinned: false },
  ]
  const sessions: AgentSession[] = []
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
    setPinned(id, pinned) {
      const tab = tabs.find((t) => t.id === id)
      if (tab) {
        tab.pinned = pinned
        emit('tab-updated', { id, pinned })
      }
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
