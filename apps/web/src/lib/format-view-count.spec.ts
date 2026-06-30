import { describe, it, expect, vi } from 'vitest'
import { formatViewCount } from '@/lib/format-view-count'
import type { TFunction } from 'i18next'

const t = vi.fn((key: string, opts?: unknown) => `${key}:${JSON.stringify(opts)}`) as unknown as TFunction

describe('formatViewCount', () => {
  it('should use viewCountRaw for counts below 1000', () => {
    formatViewCount(500, t)
    expect(t).toHaveBeenCalledWith('videoCard.viewCountRaw', expect.objectContaining({ value: expect.any(String) }))
  })

  it('should use viewCountK for counts >= 1000', () => {
    formatViewCount(1500, t)
    expect(t).toHaveBeenCalledWith('videoCard.viewCountK', expect.objectContaining({ value: expect.any(String) }))
  })

  it('should use viewCountM for counts >= 1_000_000', () => {
    formatViewCount(1_200_000, t)
    expect(t).toHaveBeenCalledWith('videoCard.viewCountM', expect.objectContaining({ value: expect.any(String) }))
  })

  it('should use viewCountK at exact boundary 1000', () => {
    formatViewCount(1000, t)
    expect(t).toHaveBeenCalledWith('videoCard.viewCountK', expect.objectContaining({ value: expect.any(String) }))
  })

  it('should use viewCountM at exact boundary 1_000_000', () => {
    formatViewCount(1_000_000, t)
    expect(t).toHaveBeenCalledWith('videoCard.viewCountM', expect.objectContaining({ value: expect.any(String) }))
  })

  it('should use viewCountRaw for zero', () => {
    formatViewCount(0, t)
    expect(t).toHaveBeenCalledWith('videoCard.viewCountRaw', expect.objectContaining({ value: expect.any(String) }))
  })
})
