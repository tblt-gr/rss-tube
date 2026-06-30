import { describe, expect, it } from 'vitest'
import {
  getResponsiveFeedColumnCount,
  getResponsiveFeedColumnVars,
} from '@/lib/responsive-feed-columns'

describe('responsive feed columns', () => {
  it('steps configured columns down at smaller breakpoints', () => {
    expect(getResponsiveFeedColumnVars(4)).toEqual({
      '--feed-grid-columns-2xl': 6,
      '--feed-grid-columns-xl': 5,
      '--feed-grid-columns-lg': 4,
      '--feed-grid-columns-md': 3,
      '--feed-grid-columns-sm': 2,
      '--feed-grid-columns-xs': 1,
    })
  })

  it('never goes below one column', () => {
    expect(getResponsiveFeedColumnVars(2)).toEqual({
      '--feed-grid-columns-2xl': 4,
      '--feed-grid-columns-xl': 3,
      '--feed-grid-columns-lg': 2,
      '--feed-grid-columns-md': 1,
      '--feed-grid-columns-sm': 1,
      '--feed-grid-columns-xs': 1,
    })
  })

  it('returns the active count for the current viewport width', () => {
    expect(getResponsiveFeedColumnCount(5, 2400)).toBe(7)
    expect(getResponsiveFeedColumnCount(5, 2100)).toBe(6)
    expect(getResponsiveFeedColumnCount(5, 1800)).toBe(5)
    expect(getResponsiveFeedColumnCount(5, 1200)).toBe(4)
    expect(getResponsiveFeedColumnCount(5, 800)).toBe(3)
    expect(getResponsiveFeedColumnCount(5, 500)).toBe(1)
  })
})
