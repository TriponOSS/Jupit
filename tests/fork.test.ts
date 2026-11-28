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
]

function applyPatches() {
  const dir = mkdtempSync(join(tmpdir(), 'jupit-fork-'))
  cpSync(fixture, dir, { recursive: true })
  execFileSync('git', ['init', '-q'], { cwd: dir })
  execFileSync('git', ['add', '-A'], { cwd: dir })
  execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@local', 'commit', '-qm', 'base'], { cwd: dir })
  for (const patch of patches) {
    execFileSync('git', ['apply', join(root, patch)], { cwd: dir })
  }
  return dir
}

describe('Chromium fork patches', () => {
  it('applies all patches cleanly in order', () => {
    expect(() => applyPatches()).not.toThrow()
  })

  it('registers chrome://jupit in the WebUI factory', () => {
    const dir = applyPatches()
    const source = readFileSync(
      join(dir, 'chrome/browser/ui/webui/chrome_web_ui_controller_factory.cc'),
      'utf8',
    )
    expect(source).toContain('url.host() == "jupit"')
    expect(source).toContain('NewWebUI<JupitUI>')
  })

  it('wires the bridge to the real TabStripModel', () => {
    const dir = applyPatches()
    const source = readFileSync(
      join(dir, 'chrome/browser/ui/webui/jupit/jupit_message_handler.cc'),
      'utf8',
    )
    expect(source).toContain('BrowserList::GetInstance()')
    expect(source).toContain('TabStripModel')
    expect(source).toContain('tabs.list')
  })

  it('keeps extension and DRM support in GN args', () => {
    const build = readFileSync(join(root, 'scripts/build.sh'), 'utf8')
    expect(build).toContain('proprietary_codecs = true')
    expect(build).toContain('ffmpeg_branding = "Chrome"')
    expect(build).toContain('enable_widevine = true')
  })

  it('has no Electron runtime dependency', () => {
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
    const deps = { ...pkg.dependencies, ...pkg.devDependencies }
    expect(Object.keys(deps).some((name) => name === 'electron')).toBe(false)
  })
})
