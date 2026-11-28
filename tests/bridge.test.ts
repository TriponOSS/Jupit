import { describe, expect, it } from 'vitest'
import { createMockBridge } from '../packages/browser-bridge/src/mock'

describe('BrowserBridge contract', () => {
  it('lists tabs with exactly one active tab', async () => {
    const bridge = createMockBridge()
    const tabs = await bridge.listTabs()
    expect(tabs.length).toBeGreaterThan(0)
    expect(tabs.filter((tab) => tab.active)).toHaveLength(1)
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

  it('lists agent sessions with a pending action', async () => {
    const bridge = createMockBridge()
    const sessions = await bridge.listSessions()
    expect(sessions.length).toBeGreaterThan(0)
    expect(sessions.some((session) => Boolean(session.pendingAction))).toBe(true)
  })

  it('steers a session and emits live output', async () => {
    const bridge = createMockBridge()
    const sessions = await bridge.listSessions()
    const output: string[] = []
    bridge.on('session-output', (payload) => {
      output.push((payload as { line: string }).line)
    })

    await bridge.steer(sessions[0].id, 'fix the failing test')
    expect(output).toContain('› fix the failing test')
  })

  it('approves an action without throwing', async () => {
    const bridge = createMockBridge()
    const sessions = await bridge.listSessions()
    await expect(bridge.approve(sessions[0].id, 'pending', true)).resolves.toBeUndefined()
  })
})
