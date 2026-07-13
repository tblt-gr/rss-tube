import { DEFAULT_FEED_COLUMNS } from '@shared/constants'
import { getStorageItem, setStorageItem } from '@/lib/safe-storage'

export const FEED_COLUMNS_CACHE_KEY = 'rsstube.feedColumns'

function isValidFeedColumns(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 8
}

export function getCachedFeedColumns(): number | null {
  const stored = getStorageItem(FEED_COLUMNS_CACHE_KEY)
  if (stored === null) return null

  const parsed = Number(stored)
  return isValidFeedColumns(parsed) ? parsed : null
}

export function setCachedFeedColumns(value: number): void {
  if (!isValidFeedColumns(value)) return

  setStorageItem(FEED_COLUMNS_CACHE_KEY, String(value))
}

export function getPreferredFeedColumns(value?: number): number {
  return value ?? getCachedFeedColumns() ?? DEFAULT_FEED_COLUMNS
}
