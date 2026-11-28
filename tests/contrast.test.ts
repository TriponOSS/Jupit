import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(join(process.cwd(), 'packages/ui/src/tokens.css'), 'utf8')

function token(name: string) {
  const match = css.match(new RegExp(`--${name}:\\s*([^;]+);`))
  if (!match) throw new Error(`missing token --${name}`)
  return match[1].trim()
}

function luminance(hex: string) {
  const channels = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)))
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

function contrast(a: string, b: string) {
  const l1 = luminance(a)
  const l2 = luminance(b)
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

describe('Neutral Dark contrast (WCAG AA)', () => {
  it.each([
    ['--text', '--bg-window'],
    ['--text-muted', '--bg-surface'],
    ['--text-faint', '--bg-surface'],
    ['--accent', '--bg-surface'],
  ])('%s on %s is at least 4.5:1', (fg, bg) => {
    expect(contrast(token(fg.slice(2)), token(bg.slice(2)))).toBeGreaterThanOrEqual(4.5)
  })

  it('text on the amber accent is at least 4.5:1', () => {
    expect(contrast(token('on-accent'), token('accent'))).toBeGreaterThanOrEqual(4.5)
  })
})
