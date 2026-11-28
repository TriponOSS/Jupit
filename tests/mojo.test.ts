import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const fixture = join(root, 'tests/fixtures/chromium')
const patches = [
  'patches/0001-jupit-webui-host.patch',
  'patches/0002-jupit-bridge-tabs.patch',
  'patches/0003-jupit-bridge-mojom.patch',
  'patches/0004-jupit-pty-host.patch',
  'patches/0005-jupit-set-pinned.patch',
]

function applyPatches() {
  const dir = mkdtempSync(join(tmpdir(), 'jupit-mojo-'))
  cpSync(fixture, dir, { recursive: true })
  execFileSync('git', ['init', '-q'], { cwd: dir })
  execFileSync('git', ['add', '-A'], { cwd: dir })
  execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@local', 'commit', '-qm', 'base'], { cwd: dir })
  for (const patch of patches) {
    execFileSync('git', ['apply', join(root, patch)], { cwd: dir })
  }
  return dir
}

describe('Jupit Mojo bridge contract', () => {
  it('applies the mojom patch on top of the WebUI patches', () => {
    expect(() => applyPatches()).not.toThrow()
  })

  it('defines a JupitBridge interface covering the BrowserBridge methods', () => {
    const dir = applyPatches()
    const mojom = readFileSync(
      join(dir, 'chrome/browser/ui/webui/jupit/jupit_bridge.mojom'),
      'utf8',
    )
    for (const method of [
      'ListTabs',
      'CreateTab',
      'CloseTab',
      'ActivateTab',
      'ReorderTabs',
      'SetPinned',
      'Navigate',
      'GetPageText',
      'Act',
      'ListSessions',
      'Steer',
      'Approve',
    ]) {
      expect(mojom, `missing ${method}`).toContain(method)
    }
  })

  it('declares a mojom BUILD target', () => {
    const dir = applyPatches()
    const build = readFileSync(
      join(dir, 'chrome/browser/ui/webui/jupit/BUILD.gn'),
      'utf8',
    )
    expect(build).toContain('mojom("mojom")')
    expect(build).toContain('jupit_bridge.mojom')
  })
})
