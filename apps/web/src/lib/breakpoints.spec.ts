import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  BREAKPOINT_QUERY,
  BREAKPOINT_WIDTH,
  MIN_BREAKPOINT_QUERY,
  MIN_BREAKPOINT_WIDTH,
} from './breakpoints'

const css = readFileSync(resolve(process.cwd(), 'src/styles/media.css'), 'utf8')

function cssMaxWidths() {
  const widths: Record<string, number> = {}
  const pattern = /@custom-media --breakpoint-(\w+) \(max-width: (\d+)px\), \(\((.+?)\)\);/g

  for (const [, name, width, pwaClause] of css.matchAll(pattern)) {
    widths[name] = Number(width)
    expect(BREAKPOINT_QUERY[name as keyof typeof BREAKPOINT_QUERY]).toContain(pwaClause)
  }

  return widths
}

function cssMinWidths() {
  const widths: Record<string, number> = {}
  const pattern = /@custom-media --breakpoint-(\w+) \(min-width: (\d+)px\);/g

  for (const [, name, width] of css.matchAll(pattern)) {
    widths[name] = Number(width)
  }

  return widths
}

describe('breakpoints', () => {
  it('mirrors the widths declared in media.css so CSS and JS switch layouts together', () => {
    expect(cssMaxWidths()).toEqual(BREAKPOINT_WIDTH)
  })

  it('mirrors the ultra-wide min-width steps declared in media.css', () => {
    expect(cssMinWidths()).toEqual(MIN_BREAKPOINT_WIDTH)
    expect(MIN_BREAKPOINT_QUERY['2xl']).toBe('(min-width: 2001px)')
  })

  it('also matches inside an installed touch PWA, whatever the viewport width', () => {
    expect(BREAKPOINT_QUERY.lg).toBe(
      '(max-width: 900px), (display-mode: standalone) and (pointer: coarse)',
    )
  })
})
