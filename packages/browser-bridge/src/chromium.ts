import type {
  ActionResult,
  AgentSession,
  BrowserBridge,
  BridgeEvent,
  Tab,
  TabId,
  TabInput,
} from './types'

type SendFn = (message: string, ...args: unknown[]) => void

interface ReplyDetail {
  id: string
  result?: unknown
  error?: string
}

interface EventDetail {
  event: BridgeEvent
  payload: unknown
}

let counter = 0

function chromeHost(): { send?: SendFn } | undefined {
  if (typeof window === 'undefined') return undefined
  return (window as unknown as { chrome?: { send?: SendFn } }).chrome
}

export function isChromiumHost(): boolean {
  return Boolean(chromeHost()?.send)
}

function call<T>(method: string, ...args: unknown[]): Promise<T> {
  const send = chromeHost()?.send
  if (!send) return Promise.reject(new Error('Chromium WebUI host is not available'))

  const id = `${method}-${++counter}`
  return new Promise<T>((resolve, reject) => {
    const onReply = (event: Event) => {
      const detail = (event as CustomEvent<ReplyDetail>).detail
      if (!detail || detail.id !== id) return
      window.removeEventListener('jupit-bridge-reply', onReply)
      if (detail.error) reject(new Error(detail.error))
      else resolve(detail.result as T)
    }
    window.addEventListener('jupit-bridge-reply', onReply)
    send('jupit', method, id, ...args)
  })
}

/**
 * BrowserBridge implementation backed by the Chromium fork's WebUI host.
 * The C++ side receives `chrome.send` messages, dispatches through Mojo
 * services, and replies by firing a `jupit-bridge-reply` CustomEvent with the
 * same message id. Events arrive as `jupit-bridge-event` CustomEvents.
 */
export function createChromiumBridge(): BrowserBridge {
  return {
    on(event: BridgeEvent, cb: (payload: unknown) => void) {
      const listener = (e: Event) => {
        const detail = (e as CustomEvent<EventDetail>).detail
        if (detail?.event === event) cb(detail.payload)
      }
      window.addEventListener('jupit-bridge-event', listener)
      return () => window.removeEventListener('jupit-bridge-event', listener)
    },

    listTabs: () => call<Tab[]>('tabs.list'),
    createTab: (input: TabInput) => call<TabId>('tabs.create', input),
    closeTab: (id: TabId) => call<void>('tabs.close', id),
    activateTab: (id: TabId) => call<void>('tabs.activate', id),
    reorderTabs: (ids: TabId[]) => call<void>('tabs.reorder', ids),
    setPinned: (id: TabId, pinned: boolean) => call<void>('tabs.pin', id, pinned),

    navigate: (id: TabId, url: string) => call<void>('nav.navigate', id, url),
    goBack: (id: TabId) => call<void>('nav.back', id),
    goForward: (id: TabId) => call<void>('nav.forward', id),
    reload: (id: TabId) => call<void>('nav.reload', id),

    getPageText: (id: TabId) => call<string>('page.text', id),
    getSelection: (id: TabId) => call<string>('page.selection', id),
    screenshot: (id: TabId) => call<string>('page.screenshot', id),
    act: (id: TabId, action) => call<ActionResult>('page.act', id, action),

    listSessions: () => call<AgentSession[]>('agent.sessions'),
    steer: (sessionId: string, direction: string) =>
      call<void>('agent.steer', sessionId, direction),
    approve: (sessionId: string, actionId: string, allow: boolean) =>
      call<void>('agent.approve', sessionId, actionId, allow),
  }
}
