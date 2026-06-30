import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  FEED_COLUMNS_CACHE_KEY,
  getCachedFeedColumns,
  setCachedFeedColumns,
} from '@/lib/feed-columns-cache'

describe('feed columns cache', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('returns the last valid cached column count', () => {
    localStorage.setItem(FEED_COLUMNS_CACHE_KEY, '5')

    expect(getCachedFeedColumns()).toBe(5)
  })

  it('ignores invalid cached values', () => {
    localStorage.setItem(FEED_COLUMNS_CACHE_KEY, '20')

    expect(getCachedFeedColumns()).toBeNull()
  })

  it('persists valid column counts', () => {
    setCachedFeedColumns(6)

    expect(localStorage.getItem(FEED_COLUMNS_CACHE_KEY)).toBe('6')
  })

  it('ignores localStorage errors', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    })

    expect(getCachedFeedColumns()).toBeNull()
    expect(() => setCachedFeedColumns(5)).not.toThrow()

    vi.unstubAllGlobals()
  })
})
