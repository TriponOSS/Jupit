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
]

function applyPatches() {
  const dir = mkdtempSync(join(tmpdir(), 'jupit-pty-'))
  cpSync(fixture, dir, { recursive: true })
  execFileSync('git', ['init', '-q'], { cwd: dir })
  execFileSync('git', ['add', '-A'], { cwd: dir })
  execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@local', 'commit', '-qm', 'base'], { cwd: dir })
  for (const patch of patches) {
    execFileSync('git', ['apply', join(root, patch)], { cwd: dir })
  }
  return dir
}

describe('Jupit PTY host', () => {
  it('applies on top of the previous fork patches', () => {
    expect(() => applyPatches()).not.toThrow()
  })

  it('declares a JupitPtyHost with the terminal lifecycle', () => {
    const dir = applyPatches()
    const header = readFileSync(
      join(dir, 'chrome/browser/ui/webui/jupit/jupit_pty_host.h'),
      'utf8',
    )
    expect(header).toContain('class JupitPtyHost')
    for (const method of ['Start', 'Write', 'Resize', 'Stop']) {
      expect(header, `missing ${method}`).toContain(method)
    }
  })

  it('is included in the WebUI BUILD target', () => {
    const dir = applyPatches()
    const build = readFileSync(
      join(dir, 'chrome/browser/ui/webui/jupit/BUILD.gn'),
      'utf8',
    )
    expect(build).toContain('jupit_pty_host.cc')
  })
})
