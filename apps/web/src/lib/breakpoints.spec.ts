import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BREAKPOINT_QUERY, BREAKPOINT_WIDTH } from './breakpoints'

const css = readFileSync(resolve(process.cwd(), 'src/styles/media.css'), 'utf8')

function cssBreakpoints() {
  const widths: Record<string, number> = {}
  const pattern = /@custom-media --bp-(\w+) \(max-width: (\d+)px\), \(\((.+?)\)\);/g

  for (const [, name, width, pwaClause] of css.matchAll(pattern)) {
    widths[name] = Number(width)
    expect(BREAKPOINT_QUERY[name as keyof typeof BREAKPOINT_QUERY]).toContain(pwaClause)
  }

  return widths
}

describe('breakpoints', () => {
  it('mirrors the widths declared in media.css so CSS and JS switch layouts together', () => {
    expect(cssBreakpoints()).toEqual(BREAKPOINT_WIDTH)
  })

  it('also matches inside an installed touch PWA, whatever the viewport width', () => {
    expect(BREAKPOINT_QUERY.lg).toBe(
      '(max-width: 900px), (display-mode: standalone) and (pointer: coarse)',
    )
  })
})
