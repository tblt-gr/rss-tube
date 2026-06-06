import type { CSSProperties } from 'react'

export interface FeedColumnVars extends CSSProperties {
  '--feed-grid-columns-2xl': number
  '--feed-grid-columns-xl': number
  '--feed-grid-columns-lg': number
  '--feed-grid-columns-md': number
  '--feed-grid-columns-sm': number
  '--feed-grid-columns-xs': number
}

function stepDown(columnCount: number, steps: number): number {
  return Math.max(1, columnCount - steps)
}

export function getResponsiveFeedColumnVars(columnCount: number): FeedColumnVars {
  return {
    '--feed-grid-columns-2xl': columnCount + 2,
    '--feed-grid-columns-xl': columnCount + 1,
    '--feed-grid-columns-lg': columnCount,
    '--feed-grid-columns-md': stepDown(columnCount, 1),
    '--feed-grid-columns-sm': stepDown(columnCount, 2),
    '--feed-grid-columns-xs': 1,
  }
}

export function getResponsiveFeedColumnCount(columnCount: number, viewportWidth: number): number {
  if (viewportWidth <= 700) return 1
  if (viewportWidth <= 900) return stepDown(columnCount, 2)
  if (viewportWidth <= 1400) return stepDown(columnCount, 1)
  if (viewportWidth <= 2000) return columnCount
  if (viewportWidth <= 2200) return columnCount + 1
  return columnCount + 2
}
