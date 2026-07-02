import { describe, it, expect, beforeEach, vi } from 'vitest'
import { StatsService } from '@modules/stats/stats.service'

const mockPrisma = { $queryRaw: async () => [] }
const mockPlaylists = { resolveLikedVideoIds: async () => new Set<number>() }

describe('StatsService.getPeriodCutoff', () => {
  let service: StatsService

  beforeEach(() => {
    service = new StatsService(mockPrisma as never, mockPlaylists as never)
  })

  it('returns cutoff ~7 days ago for "7d"', () => {
    const before = Date.now()
    const { cutoff, periodStart } = service.getPeriodCutoff('7d')
    const after = Date.now()
    expect(cutoff).not.toBeNull()
    const expected = 7 * 24 * 3600_000
    expect(before - cutoff!.getTime()).toBeGreaterThanOrEqual(expected - 1000)
    expect(after - cutoff!.getTime()).toBeLessThanOrEqual(expected + 1000)
    expect(periodStart).toBe(cutoff!.toISOString())
  })

  it('returns cutoff ~30 days ago for "30d"', () => {
    const before = Date.now()
    const { cutoff, periodStart } = service.getPeriodCutoff('30d')
    const after = Date.now()
    expect(cutoff).not.toBeNull()
    const expected = 30 * 24 * 3600_000
    expect(before - cutoff!.getTime()).toBeGreaterThanOrEqual(expected - 1000)
    expect(after - cutoff!.getTime()).toBeLessThanOrEqual(expected + 1000)
    expect(periodStart).toBe(cutoff!.toISOString())
  })

  it('returns Jan 1 of current year for "year"', () => {
    const { cutoff, periodStart } = service.getPeriodCutoff('year')
    expect(cutoff).not.toBeNull()
    const jan1 = new Date(new Date().getFullYear(), 0, 1)
    expect(cutoff!.getFullYear()).toBe(jan1.getFullYear())
    expect(cutoff!.getMonth()).toBe(0)
    expect(cutoff!.getDate()).toBe(1)
    expect(periodStart).toBe(cutoff!.toISOString())
  })

  it('returns null for "all"', () => {
    const { cutoff, periodStart } = service.getPeriodCutoff('all')
    expect(cutoff).toBeNull()
    expect(periodStart).toBeNull()
  })
})

describe('StatsService.getStats', () => {
  it('aggregates watched channels by stable channel identity', async () => {
    const prisma = {
      $queryRaw: vi
        .fn()
        .mockResolvedValueOnce([
          {
            total_watch_time_seconds: 120,
            total_videos_watched: 2,
            total_channels_watched: 1,
            longest_session_seconds: 80,
          },
        ])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]),
    }
    const service = new StatsService(prisma as never, mockPlaylists as never)

    await service.getStats({ period: 'all' })

    const summaryQuery = prisma.$queryRaw.mock.calls[0][0] as { strings: string[] }
    const topChannelsQuery = prisma.$queryRaw.mock.calls[2][0] as { strings: string[] }
    const summarySql = summaryQuery.strings.join('')
    const topChannelsSql = topChannelsQuery.strings.join('')

    expect(summarySql).toContain("'youtube:' || COALESCE(c.youtube_id, v.channel_youtube_id)")
    expect(summarySql).toContain("'channel:' || c.id::text")
    expect(summarySql).not.toContain('COUNT(DISTINCT v.channel_name)')
    expect(topChannelsSql).toContain("'youtube:' || COALESCE(c.youtube_id, v.channel_youtube_id)")
    expect(topChannelsSql).toContain("'channel:' || c.id::text")
    expect(topChannelsSql).toContain('GROUP BY channel_identity')
    expect(topChannelsSql).toContain('COALESCE(MAX(c.name), MAX(v.channel_name)) AS channel_name')
  })
})
