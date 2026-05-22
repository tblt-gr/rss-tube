import { DEFAULT_FEED_COLUMNS } from '@shared/constants'

export const FEED_COLUMNS_CACHE_KEY = 'rsstube.feedColumns'

function isValidFeedColumns(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 8
}

export function getCachedFeedColumns(): number | null {
  try {
    const stored = localStorage.getItem(FEED_COLUMNS_CACHE_KEY)
    if (stored === null) return null

    const parsed = Number(stored)
    return isValidFeedColumns(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function setCachedFeedColumns(value: number): void {
  if (!isValidFeedColumns(value)) return

  try {
    localStorage.setItem(FEED_COLUMNS_CACHE_KEY, String(value))
  } catch {
    return
  }
}

export function getPreferredFeedColumns(value?: number): number {
  return value ?? getCachedFeedColumns() ?? DEFAULT_FEED_COLUMNS
}
