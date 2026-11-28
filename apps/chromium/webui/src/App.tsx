import { useEffect, useMemo, useState } from 'react'
import {
  createChromiumBridge,
  createMockBridge,
  isChromiumHost,
  type AgentSession,
  type BrowserBridge,
  type Tab,
} from '@jupit/browser-bridge'
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from '@jupit/ui/components'

const ICONS: Record<string, string> = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm10 17-4.3-4.3',
  back: 'M15 18l-6-6 6-6',
  forward: 'M9 18l6-6-6-6',
  reload: 'M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6',
  split: 'M3 4h18v16H3zM12 4v16',
  plus: 'M12 5v14M5 12h14',
  spark: 'M12 3l1.8 4.6L18 9l-4.2 1.4L12 15l-1.8-4.6L6 9l4.2-1.4z',
  terminal: 'M4 17l6-6-6-6M12 19h8',
  note: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z',
  clipboard: 'M9 4h6v3H9zM7 5H5v15h14V5h-2',
  download: 'M12 3v12m-5-5 5 5 5-5M5 21h14',
  settings: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  close: 'M18 6 6 18M6 6l12 12',
  rows: 'M4 6h16M4 12h16M4 18h16',
  send: 'M22 2 11 13M22 2l-7 20-4-9-9-4z',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  check: 'm20 6-11 11-5-5',
  pin: 'M12 17v5M9 10V5h6v5l2 3H7z',
}

function Icon({ name, size = 16 }: { name: keyof typeof ICONS; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  )
}

export function App() {
  const bridge = useMemo<BrowserBridge>(
    () => (isChromiumHost() ? createChromiumBridge() : createMockBridge()),
    [],
  )
  const [tabs, setTabs] = useState<Tab[]>([])
  const [activeId, setActiveId] = useState('')
  const [sessions, setSessions] = useState<AgentSession[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [clipboardOpen, setClipboardOpen] = useState(false)
  const [adblockOpen, setAdblockOpen] = useState(false)
  const [blocking, setBlocking] = useState(true)
  const [space, setSpace] = useState('Work')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [density, setDensity] = useState<'compact' | 'comfortable'>('compact')

  function openAgent() {
    const tab = tabs.find((t) => t.kind === 'agent')
    if (tab) {
      setActiveId(tab.id)
      void bridge.activateTab(tab.id)
    }
  }

  function selectTab(id: string) {
    setActiveId(id)
    void bridge.activateTab(id)
  }

  async function openTab(input: { kind: 'web' | 'terminal' | 'notes' | 'agent'; title: string; cwd?: string }) {
    const id = await bridge.createTab(input)
    setTabs(await bridge.listTabs())
    setActiveId(id)
    await bridge.activateTab(id)
  }

  async function addTab() {
    await openTab({ kind: 'web', title: 'New Tab' })
  }

  async function setPin(id: string, pinned: boolean) {
    await bridge.setPinned(id, pinned)
    setTabs(await bridge.listTabs())
  }

  function closeTab(id: string) {
    const remaining = tabs.filter((t) => t.id !== id)
    setTabs(remaining)
    if (activeId === id && remaining[0]) setActiveId(remaining[0].id)
    void bridge.closeTab(id)
  }

  useEffect(() => {
    let alive = true
    void Promise.all([bridge.listTabs(), bridge.listSessions()]).then(([t, s]) => {
      if (!alive) return
      let restoredTabs = t
      let restoredActive = t.find((tab) => tab.active)?.id ?? t[0]?.id ?? ''
      try {
        const raw = localStorage.getItem('jupit:state')
        if (raw) {
          const saved = JSON.parse(raw) as { tabs?: Tab[]; activeId?: string; space?: string; density?: 'compact' | 'comfortable'; blocking?: boolean }
          if (saved.tabs?.length) {
            restoredTabs = saved.tabs
            restoredActive = saved.activeId ?? saved.tabs[0].id
          }
          if (saved.space) setSpace(saved.space)
          if (saved.density) setDensity(saved.density)
          if (typeof saved.blocking === 'boolean') setBlocking(saved.blocking)
        }
      } catch {
        // Ignore corrupt state and boot from the bridge defaults.
      }
      setTabs(restoredTabs)
      setSessions(s)
      if (restoredActive) setActiveId(restoredActive)
      if (s[0]) setSelectedId(s[0].id)
    })
    return () => {
      alive = false
    }
  }, [bridge])

  useEffect(() => {
    localStorage.setItem('jupit:state', JSON.stringify({ tabs, activeId, space, density, blocking }))
  }, [tabs, activeId, space, density, blocking])

  useEffect(() => {
    document.documentElement.dataset.density = density
  }, [density])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey
      const key = e.key.toLowerCase()
      if (mod && key === 'k') {
        e.preventDefault()
        setPaletteOpen((v) => !v)
      } else if (mod && e.shiftKey && key === 'a') {
        e.preventDefault()
        openAgent()
      } else if (mod && e.shiftKey && key === 'd') {
        e.preventDefault()
        setDensity((d) => (d === 'compact' ? 'comfortable' : 'compact'))
      } else if (e.key === 'Escape') {
        setPaletteOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const activeTab = tabs.find((t) => t.id === activeId)

  return (
    <div className="app">
      <header className="titlebar">
        <div className="brand">
          <span className="brand-mark">J</span> Jupit
        </div>
        <span className="space-name">{space}</span>
        <div className="spacer" />
        <button className="iconbtn" title="AjentPad (Ctrl+Shift+A)" onClick={openAgent}>
          <Icon name="spark" />
        </button>
        <button
          className="iconbtn"
          title="Density (Ctrl+Shift+D)"
          onClick={() => setDensity((d) => (d === 'compact' ? 'comfortable' : 'compact'))}
        >
          <Icon name="rows" />
        </button>
        <span className="titlebar-divider" />
        <div className="window-controls">
          <span />
          <span />
          <span />
        </div>
      </header>

      <div className="workspace">
        <ZenSidebar
          tabs={tabs}
          activeId={activeId}
          space={space}
          onSpace={setSpace}
          onSearch={() => setPaletteOpen(true)}
          onAgent={openAgent}
          onTerminal={() => void openTab({ kind: 'terminal', title: 'Terminal — acme/web', cwd: '~/acme/web' })}
          onNotes={() => void openTab({ kind: 'notes', title: 'Untitled note' })}
          onClipboard={() => setClipboardOpen((v) => !v)}
          onSettings={() => setSettingsOpen((v) => !v)}
          onSelectTab={selectTab}
          onCloseTab={closeTab}
          onAddTab={() => void addTab()}
          onSetPin={(id, pinned) => void setPin(id, pinned)}
        />

        <main className="content">
          <Toolbar tab={activeTab} onSearch={() => setPaletteOpen(true)} onAdblock={() => setAdblockOpen((v) => !v)} />

          {activeTab?.kind === 'agent' ? (
            <AgentView bridge={bridge} sessions={sessions} selectedId={selectedId} onSelect={setSelectedId} />
          ) : activeTab?.kind === 'notes' ? (
            <NotesView />
          ) : (
            <WebView onOpenAgent={openAgent} tab={activeTab} sessionCount={sessions.length} />
          )}
        </main>
      </div>

      {settingsOpen && (
        <div className="settings-popover">
          <div className="clip-head">Settings <kbd>esc</kbd></div>
          <div className="setting-group">
            <div className="setting-label">Appearance</div>
            <button className="setting-row" onClick={() => setDensity((d) => (d === 'compact' ? 'comfortable' : 'compact'))}>
              <span>Density</span><span className="setting-value">{density}</span>
            </button>
          </div>
          <div className="setting-group">
            <div className="setting-label">Privacy</div>
            <label className="setting-row">
              <span>Block trackers</span>
              <Switch checked={blocking} onCheckedChange={(v) => setBlocking(v)} />
            </label>
          </div>
          <div className="setting-group">
            <div className="setting-label">Agent provider</div>
            <Select defaultValue="byok">
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="byok">Bring your own key</SelectItem>
                <SelectItem value="local">Local (Ollama)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="setting-group">
            <div className="setting-label">Updates</div>
            <button className="setting-row"><span>Check for updates</span><span className="setting-value">v0.1.0</span></button>
          </div>
        </div>
      )}

      {adblockOpen && (
        <div className="adblock-popover">
          <div className="clip-head">Ad blocking <kbd>{blocking ? 'On' : 'Off'}</kbd></div>
          <label className="site-toggle">
            <Switch checked={blocking} onCheckedChange={(v) => setBlocking(v)} />
            Block trackers on {activeTab?.url ?? 'this site'}
          </label>
        </div>
      )}

      {clipboardOpen && (
        <div className="clipboard-popover">
          <div className="clip-head">Clipboard history <kbd>⌘⇧V</kbd></div>
          <div className="empty-note">No clipboard history yet. Copy something to see it here.</div>
        </div>
      )}

      <Palette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        tabs={tabs}
        onAgent={() => {
          openAgent()
          setPaletteOpen(false)
        }}
        onSelect={(id) => {
          selectTab(id)
          setPaletteOpen(false)
        }}
        onDensity={() => {
          setDensity((d) => (d === 'compact' ? 'comfortable' : 'compact'))
          setPaletteOpen(false)
        }}
      />
    </div>
  )
}

function ZenSidebar({
  tabs,
  activeId,
  space,
  onSpace,
  onSearch,
  onAgent,
  onTerminal,
  onNotes,
  onClipboard,
  onSettings,
  onSelectTab,
  onCloseTab,
  onAddTab,
  onSetPin,
}: {
  tabs: Tab[]
  activeId: string
  space: string
  onSpace: (space: string) => void
  onSearch: () => void
  onAgent: () => void
  onTerminal: () => void
  onNotes: () => void
  onClipboard: () => void
  onSettings: () => void
  onSelectTab: (id: string) => void
  onCloseTab: (id: string) => void
  onAddTab: () => void
  onSetPin: (id: string, pinned: boolean) => void
}) {
  return (
    <aside className="zen-sidebar">
      <button className="zen-search" onClick={onSearch}>
        <Icon name="search" size={14} /> Search or enter URL <kbd>⌘K</kbd>
      </button>

      <div className="zen-spaces">
        {['Work', 'Personal', 'Research'].map((name) => (
          <button
            key={name}
            className={`rail-space${space === name ? ' active' : ''}`}
            title={name}
            onClick={() => onSpace(name)}
          >
            {name[0]}
          </button>
        ))}
        <button className="rail-btn" title="AjentPad" onClick={onAgent}>
          <Icon name="spark" size={14} />
        </button>
      </div>

      <div className="zen-grid">
        {tabs.filter((tab) => tab.pinned).length === 0 ? (
          <div className="zen-grid-empty">Pin a tab to see it here</div>
        ) : (
          tabs.filter((tab) => tab.pinned).map((tab) => (
            <button
              key={tab.id}
              className={`zen-quick${tab.id === activeId ? ' active' : ''}`}
              title={tab.title}
              onClick={() => onSelectTab(tab.id)}
            >
              <span className={`fav fav-${tab.kind}`}>
                <Icon name={tab.kind === 'agent' ? 'spark' : tab.kind === 'terminal' ? 'terminal' : 'search'} size={14} />
              </span>
              <span
                className="zen-quick-pin"
                role="button"
                tabIndex={0}
                aria-label={`Unpin ${tab.title}`}
                onClick={(e) => {
                  e.stopPropagation()
                  onSetPin(tab.id, false)
                }}
              >
                <Icon name="pin" size={10} />
              </span>
            </button>
          ))
        )}
      </div>

      <div className="zen-tabs-heading">Tabs <span>{tabs.length}</span></div>
      <div className="zen-tab-list">
        {tabs.filter((tab) => !tab.pinned).length === 0 ? (
          <div className="zen-list-empty">No open tabs</div>
        ) : (
          tabs.filter((tab) => !tab.pinned).map((tab) => (
            <button
              key={tab.id}
              className={`tab-chip${tab.id === activeId ? ' active' : ''}`}
              onClick={() => onSelectTab(tab.id)}
              title={tab.title}
            >
              <span className={`fav fav-${tab.kind}`}>
                <Icon name={tab.kind === 'agent' ? 'spark' : tab.kind === 'terminal' ? 'terminal' : 'search'} size={13} />
              </span>
              <span className="label">{tab.title}</span>
              <span
                className="tab-pin"
                role="button"
                tabIndex={0}
                aria-label={`Pin ${tab.title}`}
                onClick={(e) => {
                  e.stopPropagation()
                  onSetPin(tab.id, true)
                }}
              >
                <Icon name="pin" size={12} />
              </span>
              <span
                className="tab-close"
                role="button"
                tabIndex={0}
                aria-label={`Close ${tab.title}`}
                onClick={(e) => {
                  e.stopPropagation()
                  onCloseTab(tab.id)
                }}
              >
                <Icon name="close" size={12} />
              </span>
            </button>
          ))
        )}
      </div>

      <button className="tab-add" onClick={onAddTab}>
        <Icon name="plus" size={14} /> New tab
      </button>

      <div className="zen-footer">
        <button className="rail-btn" title="Terminal" onClick={onTerminal}><Icon name="terminal" size={15} /></button>
        <button className="rail-btn" title="Notes" onClick={onNotes}><Icon name="note" size={15} /></button>
        <button className="rail-btn" title="Clipboard" onClick={onClipboard}><Icon name="clipboard" size={15} /></button>
        <div className="spacer" />
        <button className="rail-btn" title="Settings" onClick={onSettings}><Icon name="settings" size={15} /></button>
        <button className="rail-space profile" title="Profile">T</button>
      </div>
    </aside>
  )
}

function Toolbar({ tab, onSearch, onAdblock }: { tab?: Tab; onSearch: () => void; onAdblock: () => void }) {
  return (
    <div className="toolbar">
      <button className="iconbtn" title="Back"><Icon name="back" /></button>
      <button className="iconbtn" title="Forward"><Icon name="forward" /></button>
      <button className="iconbtn" title="Reload"><Icon name="reload" /></button>
      <div
        className="toolbar-url"
        role="button"
        tabIndex={0}
        onClick={onSearch}
        onKeyDown={(e) => e.key === 'Enter' && onSearch()}
      >
        <Icon name="search" size={14} />
        <span className="ph">{tab?.url ?? 'Search or enter URL'}</span>
        <button
          className="shield"
          title="Ad and tracker blocking"
          onClick={(e) => {
            e.stopPropagation()
            onAdblock()
          }}
        >
          <Icon name="shield" size={14} />
        </button>
      </div>
      <button className="iconbtn" title="Split view"><Icon name="split" /></button>
    </div>
  )
}

function WebView({
  onOpenAgent,
  tab,
  sessionCount,
}: {
  onOpenAgent: () => void
  tab?: Tab
  sessionCount: number
}) {
  if (tab?.kind === 'terminal') {
    return (
      <section className="pane term">
        <div className="term-head">
          <Icon name="terminal" size={14} /> {tab.cwd ?? 'terminal'} <span className="tag">pty</span>
        </div>
        <div className="term-body">
          <div><span className="prompt">$</span></div>
        </div>
      </section>
    )
  }

  return (
    <section className="pane web">
      <div className="web-surface">
        <div className="web-surface-title">{tab?.title ?? 'New Tab'}</div>
        <div className="web-surface-url">{tab?.url ?? 'about:blank'}</div>
        <div className="web-surface-hint">Page content is rendered by the Chromium engine.</div>
      </div>
      <button className="ask-bar" onClick={onOpenAgent}>
        <Icon name="spark" size={14} /> Steer agents · {sessionCount} sessions <kbd>⌘⇧A</kbd>
      </button>
    </section>
  )
}

function AgentView({
  bridge,
  sessions,
  selectedId,
  onSelect,
}: {
  bridge: BrowserBridge
  sessions: AgentSession[]
  selectedId: string
  onSelect: (id: string) => void
}) {
  const [lines, setLines] = useState<string[]>([])
  const [direction, setDirection] = useState('')
  const [approval, setApproval] = useState<'pending' | 'running' | 'done' | 'denied'>('pending')
  const session = sessions.find((s) => s.id === selectedId)

  useEffect(() => {
    setApproval('pending')
    setLines([])
    return bridge.on('session-output', (payload) => {
      const event = payload as { sessionId?: string; line?: string }
      if (event.sessionId !== selectedId || !event.line) return
      setLines((prev) => [...prev, event.line!])
    })
  }, [bridge, selectedId])

  function steer() {
    const text = direction.trim()
    if (!text || !session) return
    setDirection('')
    void bridge.steer(session.id, text)
  }

  return (
    <div className="sessions-layout">
      <section className="session-list">
        <div className="session-heading">Sessions <span>{sessions.length}</span></div>
        <div className="session-rows">
          {sessions.length === 0 ? (
            <div className="empty-note">No running agent sessions yet. Start one from your terminal or IDE.</div>
          ) : (
            sessions.map((s) => (
            <button
              key={s.id}
              className={`session-row${s.id === selectedId ? ' active' : ''}`}
              onClick={() => onSelect(s.id)}
            >
              <div className="top">
                <span className="title">{s.title}</span>
              </div>
              <div className="meta">
                <span className={`status ${s.status === 'Running' || s.status === 'Done' ? 'live' : 'building'}`}>
                  {s.status}
                </span>
                <span>{s.agent} · {s.cwd}</span>
              </div>
            </button>
            ))
          )}
        </div>
      </section>

      <section className="session-detail">
        <div className="detail-head">
          <span className="detail-title">{session?.title ?? 'No session selected'}</span>
          <span className={`status ${session?.status === 'Needs input' || session?.status === 'Paused' ? 'building' : 'live'}`}>
            {session?.status ?? 'Running'}
          </span>
        </div>

        <div className="session-log">
          {lines.map((line, i) => (
            <div key={i} className={line.startsWith('✗') ? 'log-line err' : line.startsWith('✓') ? 'log-line ok' : 'log-line'}>
              {line.startsWith('›') ? <span className="p">{line.slice(0, 1)} </span> : null}
              {line.startsWith('›') ? line.slice(2) : line}
            </div>
          ))}
        </div>

        {session?.pendingAction && (
          <div className="approval detail">
            {approval === 'pending' && (
              <>
                <div className="act"><Icon name="terminal" size={14} /> Approve action</div>
                <div className="code">{session.pendingAction}</div>
                <div className="btns">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      void bridge.approve(session.id, 'pending', true)
                      setApproval('running')
                      window.setTimeout(() => setApproval('done'), 800)
                    }}
                  >
                    Allow
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      void bridge.approve(session.id, 'pending', false)
                      setApproval('denied')
                    }}
                  >
                    Deny
                  </Button>
                </div>
                <label className="always"><Checkbox defaultChecked /> Always allow for this agent</label>
              </>
            )}
            {approval === 'running' && <div className="act">Applying…</div>}
            {approval === 'done' && <div className="act done"><Icon name="check" size={14} /> Approved — session resumed</div>}
            {approval === 'denied' && <div className="denied">Action rejected — agent waiting for direction.</div>}
          </div>
        )}

        <div className="steer-bar">
          <textarea
            rows={1}
            value={direction}
            placeholder="Send direction to this session…"
            onChange={(e) => setDirection(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                steer()
              }
            }}
          />
          <button className="send" title="Send direction" onClick={steer}><Icon name="send" size={14} /></button>
        </div>
      </section>
    </div>
  )
}

function NotesView() {
  const [title, setTitle] = useState('Untitled note')
  const [body, setBody] = useState('')

  return (
    <div className="notes-view">
      <div className="notes-head">
        <input value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Note title" />
        <span className="save"><Icon name="check" size={12} /> Saved</span>
      </div>
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Write a note…"
        aria-label="Note body"
      />
    </div>
  )
}

function Palette({
  open,
  onOpenChange,
  tabs,
  onAgent,
  onSelect,
  onDensity,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  tabs: Tab[]
  onAgent: () => void
  onSelect: (id: string) => void
  onDensity: () => void
}) {
  const [query, setQuery] = useState('')
  const rows = [
    { label: 'Open AjentPad tab', hint: '⌘⇧A', run: onAgent },
    { label: 'Toggle density', hint: '⌘⇧D', run: onDensity },
    ...tabs.map((t) => ({ label: t.title, hint: '', run: () => onSelect(t.id) })),
  ].filter((r) => r.label.toLowerCase().includes(query.toLowerCase()))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="palette" aria-label="Command palette">
        <DialogTitle className="sr-only">Command palette</DialogTitle>
        <div className="pal-input">
          <Icon name="search" size={18} />
          <input
            autoFocus
            value={query}
            placeholder="Type a command, tab, or URL…"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && rows[0]?.run()}
          />
          <kbd>esc</kbd>
        </div>
        <div className="pal-list">
          {rows.map((row) => (
            <button key={row.label} className="pal-row" onClick={row.run}>
              <span className="label">{row.label}</span>
              {row.hint && <kbd>{row.hint}</kbd>}
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
