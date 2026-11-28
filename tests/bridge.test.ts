import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createMockBridge } from '../packages/browser-bridge/src/mock'

describe('BrowserBridge contract', () => {
  it('starts from real local state only — one blank tab, no sessions', async () => {
    const bridge = createMockBridge()
    const tabs = await bridge.listTabs()
    expect(tabs).toHaveLength(1)
    expect(tabs[0]).toMatchObject({ title: 'New Tab', url: 'about:blank', active: true })
    expect(await bridge.listSessions()).toEqual([])
  })

  it('contains no fabricated demo fixtures', () => {
    const source = readFileSync(join(process.cwd(), 'packages/browser-bridge/src/mock.ts'), 'utf8')
    for (const fake of ['Acme', 'Claude Code', 'Codex', 'deployments', '8f3c1a2']) {
      expect(source, `fake fixture "${fake}" still present`).not.toContain(fake)
    }
  })

  it('creates, activates and closes a tab, emitting events', async () => {
    const bridge = createMockBridge()
    const events: string[] = []
    bridge.on('tab-created', () => events.push('created'))
    bridge.on('tab-closed', () => events.push('closed'))

    const id = await bridge.createTab({ kind: 'notes', title: 'Test note' })
    expect((await bridge.listTabs()).some((tab) => tab.id === id)).toBe(true)

    await bridge.activateTab(id)
    expect((await bridge.listTabs()).find((tab) => tab.id === id)?.active).toBe(true)

    await bridge.closeTab(id)
    expect((await bridge.listTabs()).some((tab) => tab.id === id)).toBe(false)
    expect(events).toEqual(['created', 'closed'])
  })

  it('pins and unpins a tab', async () => {
    const bridge = createMockBridge()
    const tabs = await bridge.listTabs()
    await bridge.setPinned(tabs[0].id, true)
    expect((await bridge.listTabs())[0].pinned).toBe(true)
    await bridge.setPinned(tabs[0].id, false)
    expect((await bridge.listTabs())[0].pinned).toBe(false)
  })

  it('steers a session by emitting live output', async () => {
    const bridge = createMockBridge()
    const output: string[] = []
    bridge.on('session-output', (payload) => output.push((payload as { line: string }).line))
    await expect(bridge.steer('session-1', 'fix the failing test')).resolves.toBeUndefined()
    expect(output).toContain('› fix the failing test')
  })
})
