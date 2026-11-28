import { useEffect, useMemo, useRef, useState } from 'react'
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

const CLIPBOARD = [
  'deploy rollback --to 481 --env staging',
  'https://github.com/TriponOSS/Jupit/pull/318',
  'Validate the migration before merging.',
]

const INITIAL_LOG = [
  '› Read src/auth/middleware.ts',
  '✓ Analyzed 12 references',
  '› Edit src/auth/middleware.ts',
  '✓ Applied patch (3 hunks)',
  '› Run pnpm test -- auth',
  '✗ 2 tests failing: session expiry',
  '  waiting for direction…',
]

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
        <IconRail
          onSearch={() => setPaletteOpen(true)}
          onAgent={openAgent}
          onTerminal={() => void openTab({ kind: 'terminal', title: 'Terminal — acme/web', cwd: '~/acme/web' })}
          onNotes={() => void openTab({ kind: 'notes', title: 'Untitled note' })}
          onClipboard={() => setClipboardOpen((v) => !v)}
          space={space}
          onSpace={setSpace}
          onSettings={() => setSettingsOpen((v) => !v)}
        />

        <main className="content">
          <Toolbar tab={activeTab} onSearch={() => setPaletteOpen(true)} onAdblock={() => setAdblockOpen((v) => !v)} />

          {activeTab?.kind === 'agent' ? (
            <AgentView bridge={bridge} sessions={sessions} selectedId={selectedId} onSelect={setSelectedId} />
          ) : activeTab?.kind === 'notes' ? (
            <NotesView />
          ) : (
            <WebView onOpenAgent={openAgent} onDropTab={selectTab} />
          )}

          <div className="tab-rail">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                draggable
                onDragStart={(e) => e.dataTransfer.setData('text/tab-id', tab.id)}
                className={`tab-chip${tab.id === activeId ? ' active' : ''}`}
                onClick={() => selectTab(tab.id)}
                title={tab.title}
              >
                <span className={`fav fav-${tab.kind}`}>
                  <Icon name={tab.kind === 'agent' ? 'spark' : tab.kind === 'terminal' ? 'terminal' : 'search'} size={10} />
                </span>
                <span className="label">{tab.title}</span>
                <span
                  className="tab-close"
                  role="button"
                  tabIndex={0}
                  aria-label={`Close ${tab.title}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    closeTab(tab.id)
                  }}
                >
                  <Icon name="close" size={12} />
                </span>
              </button>
            ))}
            <button className="tab-add" aria-label="New tab" onClick={() => void bridge.createTab({ kind: 'web', title: 'New Tab' })}>
              <Icon name="plus" size={14} />
            </button>
            <div className="spacer" />
            <span className="tab-meta">{tabs.length} tabs</span>
          </div>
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
          <div className="clip-head">Ad blocking <kbd>12 blocked</kbd></div>
          <label className="site-toggle">
            <Switch checked={blocking} onCheckedChange={(v) => setBlocking(v)} />
            Block trackers on {activeTab?.url ?? 'this site'}
          </label>
          <div className="blocked-list">
            <span>doubleclick.net</span>
            <span>google-analytics.com</span>
            <span>segment.io</span>
          </div>
        </div>
      )}

      {clipboardOpen && (
        <div className="clipboard-popover">
          <div className="clip-head">Clipboard history <kbd>⌘⇧V</kbd></div>
          {CLIPBOARD.map((item, i) => (
            <button
              key={item}
              className="clip-row"
              onClick={() => {
                void navigator.clipboard?.writeText(item)
                setClipboardOpen(false)
              }}
            >
              <span>{item}</span>
              <span className="clip-time">{i * 3}m ago</span>
            </button>
          ))}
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

function IconRail({
  onSearch,
  onAgent,
  onTerminal,
  onNotes,
  onClipboard,
  space,
  onSpace,
  onSettings,
}: {
  onSearch: () => void
  onAgent: () => void
  onTerminal: () => void
  onNotes: () => void
  onClipboard: () => void
  space: string
  onSpace: (space: string) => void
  onSettings: () => void
}) {
  return (
    <aside className="rail">
      <button className="rail-btn" title="Search (Ctrl+K)" onClick={onSearch}>
        <Icon name="search" />
      </button>
      <div className="rail-divider" />
      <button className={`rail-space${space === 'Work' ? ' active' : ''}`} title="Work" onClick={() => onSpace('Work')}>W</button>
      <button className={`rail-space${space === 'Personal' ? ' active' : ''}`} title="Personal" onClick={() => onSpace('Personal')}>P</button>
      <button className={`rail-space${space === 'Research' ? ' active' : ''}`} title="Research" onClick={() => onSpace('Research')}>R</button>
      <button className="rail-btn" title="AjentPad" onClick={onAgent}>
        <Icon name="spark" />
      </button>
      <div className="rail-divider" />
      <button className="rail-btn" title="Terminal" onClick={onTerminal}><Icon name="terminal" /></button>
      <button className="rail-btn" title="Notes" onClick={onNotes}><Icon name="note" /></button>
      <button className="rail-btn" title="Clipboard" onClick={onClipboard}><Icon name="clipboard" /></button>
      <div className="spacer" />
      <button className="rail-btn" title="Downloads"><Icon name="download" /></button>
      <button className="rail-btn" title="Settings" onClick={onSettings}><Icon name="settings" /></button>
      <button className="rail-space profile" title="Profile">T</button>
    </aside>
  )
}

function Toolbar({ tab, onSearch, onAdblock }: { tab?: Tab; onSearch: () => void; onAdblock: () => void }) {
  return (
    <div className="toolbar">
      <button className="iconbtn" title="Back"><Icon name="back" /></button>
      <button className="iconbtn" title="Forward"><Icon name="forward" /></button>
      <button className="iconbtn" title="Reload"><Icon name="reload" /></button>
      <button className="toolbar-url" onClick={onSearch}>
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
          <Icon name="shield" size={14} /> 12
        </button>
      </button>
      <button className="iconbtn" title="Split view"><Icon name="split" /></button>
    </div>
  )
}

function WebView({ onOpenAgent, onDropTab }: { onOpenAgent: () => void; onDropTab: (id: string) => void }) {
  const [ratio, setRatio] = useState(0.62)
  const [dropActive, setDropActive] = useState(false)
  const dragging = useRef(false)

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (!dragging.current) return
      const container = document.querySelector('.split')
      if (!container) return
      const rect = container.getBoundingClientRect()
      const next = (e.clientY - rect.top) / rect.height
      setRatio(Math.min(0.8, Math.max(0.25, next)))
    }
    const up = () => {
      dragging.current = false
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
  }, [])

  return (
    <div
      className={`split${dropActive ? ' drop-active' : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        setDropActive(true)
      }}
      onDragLeave={() => setDropActive(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDropActive(false)
        const id = e.dataTransfer.getData('text/tab-id')
        if (id) onDropTab(id)
      }}
    >
      <section className="pane web" style={{ flex: ratio }}>
        <div className="site-nav">
          <div className="site-logo"><span className="site-mark">A</span> Acme Cloud</div>
          <nav>
            <a className="on">Deployments</a>
            <a>Builds</a>
            <a>Logs</a>
            <a>Settings</a>
          </nav>
          <span className="env-pill">staging</span>
        </div>
        <div className="web-scroll">
          <div className="crumbs">Projects / <b>acme-web</b> / Deployments</div>
          <div className="page-head">
            <div>
              <h1>Deployments</h1>
              <p>Track builds and roll back safely.</p>
            </div>
            <Button variant="primary" size="sm"><Icon name="plus" size={12} /> New deployment</Button>
          </div>
          <div className="stats">
            <div className="stat"><span className="lab">Current</span><span className="val">v2.14.1</span><span className="sub">live · 42m ago</span></div>
            <div className="stat"><span className="lab">Success rate</span><span className="val">96.4%</span><span className="sub">last 30 days</span></div>
            <div className="stat"><span className="lab">Avg build</span><span className="val">3m 12s</span><span className="sub">−18s vs last week</span></div>
          </div>
          <div className="table">
            <div className="thead"><span>Deployment</span><span>Environment</span><span>Status</span><span>Commit</span></div>
            <div className="trow"><span>#482 · v2.15.0</span><span>staging</span><span className="status failed">Failed</span><span className="mono">8f3c1a2</span></div>
            <div className="trow"><span>#481 · v2.14.1</span><span>production</span><span className="status live">Live</span><span className="mono">4d9e0b1</span></div>
            <div className="trow"><span>#480 · v2.14.1</span><span>staging</span><span className="status live">Live</span><span className="mono">4d9e0b1</span></div>
          </div>
        </div>
        <button className="ask-bar" onClick={onOpenAgent}>
          <Icon name="spark" size={14} /> Steer agents · 3 running <kbd>⌘⇧A</kbd>
        </button>
      </section>
      <div className="split-divider" onPointerDown={() => { dragging.current = true }} title="Drag to resize" />
      <section className="pane term" style={{ flex: 1 - ratio }}>
        <div className="term-head"><Icon name="terminal" size={14} /> ~/acme/web <span className="tag">zsh</span></div>
        <div className="term-body">
          <div><span className="prompt">acme/web</span> <span className="branch">main</span> $ pnpm dev</div>
          <div className="out">  VITE v6.0.3  ready in 312 ms</div>
          <div className="out">  ➜  Local:   http://localhost:3000/</div>
          <div className="gap" />
          <div><span className="prompt">acme/web</span> <span className="branch">main</span> $ git status</div>
          <div className="out">On branch main</div>
          <div className="out">Your branch is up to date with 'origin/main'.</div>
        </div>
      </section>
    </div>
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
  const [lines, setLines] = useState<string[]>(INITIAL_LOG)
  const [direction, setDirection] = useState('')
  const [approval, setApproval] = useState<'pending' | 'running' | 'done' | 'denied'>('pending')
  const session = sessions.find((s) => s.id === selectedId)

  function steer() {
    const text = direction.trim()
    if (!text || !session) return
    setLines((prev) => [...prev, `› ${text}`])
    setDirection('')
    void bridge.steer(session.id, text)
    window.setTimeout(() => setLines((prev) => [...prev, '✓ Direction received — agent continuing']), 400)
  }

  return (
    <div className="sessions-layout">
      <section className="session-list">
        <div className="session-filters">
          <button className="filter-chip active">All <span>{sessions.length}</span></button>
          <button className="filter-chip">Running <span>2</span></button>
          <button className="filter-chip">Needs input <span>1</span></button>
          <button className="filter-chip">Done <span>1</span></button>
        </div>
        <div className="session-rows">
          {sessions.map((s) => (
            <button
              key={s.id}
              className={`session-row${s.id === selectedId ? ' active' : ''}`}
              onClick={() => onSelect(s.id)}
            >
              <div className="top">
                <span className={`agent-badge ${s.agent.split(' ')[0].toLowerCase()}`}>{s.agent}</span>
                <span className="title">{s.title}</span>
                <span className="time">{s.elapsed}</span>
              </div>
              <div className="meta">
                <span className={`status ${s.status === 'Running' || s.status === 'Done' ? 'live' : 'building'}`}>
                  {s.status}
                </span>
                <span>{s.cwd}</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      <section className="session-detail">
        <div className="detail-head">
          <span className={`agent-badge ${session?.agent.split(' ')[0].toLowerCase() ?? 'claude'}`}>
            {session?.agent ?? 'Claude Code'}
          </span>
          <span className="detail-title">{session?.title ?? 'No session selected'}</span>
          <span className="status live">{session?.status ?? 'Running'}</span>
          <div className="spacer" />
          <span className="detail-meta">{session?.cwd ?? ''}</span>
        </div>

        <div className="session-log">
          {lines.map((line, i) => (
            <div key={i} className={line.startsWith('✗') ? 'log-line err' : line.startsWith('✓') ? 'log-line ok' : 'log-line'}>
              {line.startsWith('›') ? <span className="p">{line.slice(0, 1)} </span> : null}
              {line.startsWith('›') ? line.slice(2) : line}
            </div>
          ))}
        </div>

        <div className="approval detail">
          {approval === 'pending' && (
            <>
              <div className="act"><Icon name="terminal" size={14} /> Approve patch</div>
              <div className="code">src/auth/middleware.ts · 3 hunks</div>
              <div className="btns">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setApproval('running')
                    window.setTimeout(() => setApproval('done'), 1000)
                  }}
                >
                  Allow
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setApproval('denied')}>Deny</Button>
              </div>
              <label className="always"><Checkbox defaultChecked /> Always allow for this agent</label>
            </>
          )}
          {approval === 'running' && <div className="act">Applying patch…</div>}
          {approval === 'done' && <div className="act done"><Icon name="check" size={14} /> Applied — session resumed</div>}
          {approval === 'denied' && <div className="denied">Patch rejected — agent waiting for direction.</div>}
        </div>

        <div className="steer-bar">
          <button className="iconbtn sm" title="Attach context"><Icon name="plus" size={14} /></button>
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
