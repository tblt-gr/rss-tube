import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NotFoundException } from '@nestjs/common'
import { SuggestionsService } from '@modules/videos/suggestions.service'

function createMockPrisma() {
  return {
    video: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
    },
    category: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    $queryRaw: vi.fn(),
  }
}

function createMockPlaylists() {
  return {
    resolveLikedVideoIds: vi.fn().mockResolvedValue(new Set<number>()),
  }
}

describe('SuggestionsService', () => {
  let service: SuggestionsService
  let prisma: ReturnType<typeof createMockPrisma>
  let playlists: ReturnType<typeof createMockPlaylists>

  beforeEach(() => {
    prisma = createMockPrisma()
    playlists = createMockPlaylists()
    service = new SuggestionsService(prisma as never, playlists as never)
  })

  describe('findSuggestions', () => {
    function makeSourceVideo(overrides: Partial<Record<string, unknown>> = {}) {
      return {
        id: 1,
        youtubeId: 'src1234567',
        channelId: 10,
        channelName: 'Source Channel',
        channelAvatarUrl: null,
        title: 'Source Video',
        description: null,
        thumbnailUrl: null,
        publishedAt: new Date('2024-01-01'),
        duration: null,
        viewCount: null,
        isHidden: false,
        isShort: false,
        isLive: false,
        watchedAt: null,
        savedPosition: null,
        createdAt: new Date('2024-01-01'),
        channel: { id: 10, name: 'Source Channel' },
        ...overrides,
      }
    }

    function makeRawRow(overrides: Partial<Record<string, unknown>> = {}) {
      return {
        id: 2,
        youtube_id: 'vid1234567',
        channel_id: 20,
        channel_name: 'Other Channel',
        channel_avatar_url: null,
        channel_youtube_id: 'UCother',
        title: 'Other Video',
        description: null,
        thumbnail_url: null,
        published_at: new Date('2024-01-02'),
        duration: null,
        view_count: null,
        is_hidden: false,
        is_short: false,
        is_live: false,
        watched_at: null,
        saved_position: null,
        created_at: new Date('2024-01-02'),
        weight: 1,
        ...overrides,
      }
    }

    function makeRows(start: number, count: number, overrides: Record<string, unknown> = {}) {
      return Array.from({ length: count }, (_, i) => makeRawRow({ id: start + i, ...overrides }))
    }

    function makeCatRows(start: number, count: number, categoryId: number) {
      return Array.from({ length: count }, (_, i) =>
        makeRawRow({ id: start + i, suggestion_category_id: categoryId }),
      )
    }

    it('should throw NotFoundException when source video does not exist', async () => {
      prisma.video.findUnique.mockResolvedValue(null)

      await expect(service.findSuggestions(999)).rejects.toThrow(NotFoundException)
    })

    it('should return empty array when no other videos exist', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.$queryRaw.mockResolvedValue([])

      const result = await service.findSuggestions(1)

      expect(result.videos).toHaveLength(0)
    })

    it('should include videos returned by the query', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.$queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([makeRawRow({ id: 2 })])

      const result = await service.findSuggestions(1)

      const ids = result.videos.map((v) => v.id)
      expect(ids).not.toContain(1)
      expect(ids).toContain(2)
    })

    it('should pass through non-hidden videos from query result', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.$queryRaw
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([makeRawRow({ id: 2, is_hidden: false })])

      const result = await service.findSuggestions(1)

      expect(result.videos.every((v) => !v.isHidden)).toBe(true)
    })

    it('should mix channel, category and other videos when categories exist', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.category.findMany.mockResolvedValue([{ id: 5, name: 'Tech' }])
      prisma.$queryRaw
        .mockResolvedValueOnce(makeRows(100, 20))
        .mockResolvedValueOnce(makeRows(300, 20))
        .mockResolvedValueOnce(makeCatRows(200, 20, 5))

      const result = await service.findSuggestions(1)

      const ids = result.videos.map((v) => v.id)
      expect(ids).toHaveLength(20)
      expect(ids.filter((id) => id >= 100 && id < 200)).toHaveLength(10)
      expect(ids.filter((id) => id >= 200 && id < 300)).toHaveLength(6)
      expect(ids.filter((id) => id >= 300 && id < 400)).toHaveLength(4)
    })

    it('should exclude only non-muted shared categories from the other bucket', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.category.findMany.mockResolvedValue([{ id: 5, name: 'Tech' }])
      prisma.$queryRaw.mockResolvedValue([])

      await service.findSuggestions(1)

      const otherSql = prisma.$queryRaw.mock.calls[1][0] as { values: unknown[] }
      expect(otherSql.values).toContain(5)
    })

    it('should redistribute slots when the category bucket is short', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.category.findMany.mockResolvedValue([{ id: 5, name: 'Tech' }])
      prisma.$queryRaw
        .mockResolvedValueOnce(makeRows(100, 20))
        .mockResolvedValueOnce(makeRows(300, 20))
        .mockResolvedValueOnce([])

      const result = await service.findSuggestions(1)

      const ids = result.videos.map((v) => v.id)
      expect(ids).toHaveLength(20)
      expect(new Set(ids).size).toBe(20)
    })

    it('should divide the category quota across multiple categories', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.category.findMany.mockResolvedValue([
        { id: 5, name: 'A' },
        { id: 6, name: 'B' },
        { id: 7, name: 'C' },
      ])
      prisma.$queryRaw
        .mockResolvedValueOnce(makeRows(100, 20))
        .mockResolvedValueOnce(makeRows(500, 20))
        .mockResolvedValueOnce([
          ...makeCatRows(200, 5, 5),
          ...makeCatRows(300, 5, 6),
          ...makeCatRows(400, 5, 7),
        ])

      const result = await service.findSuggestions(1)

      const ids = result.videos.map((v) => v.id)
      expect(ids).toHaveLength(20)
      expect(ids.filter((id) => id >= 200 && id < 300)).toHaveLength(2)
      expect(ids.filter((id) => id >= 300 && id < 400)).toHaveLength(2)
      expect(ids.filter((id) => id >= 400 && id < 500)).toHaveLength(2)
      expect(ids.filter((id) => id >= 100 && id < 200)).toHaveLength(10)
      expect(ids.filter((id) => id >= 500 && id < 600)).toHaveLength(4)
    })

    it('should take categories in order when there are more categories than slots', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      const cats = Array.from({ length: 8 }, (_, i) => ({ id: 10 + i, name: `C${i}` }))
      prisma.category.findMany.mockResolvedValue(cats)
      prisma.$queryRaw
        .mockResolvedValueOnce(makeRows(100, 20))
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce(
          cats.map((cat, i) => makeRawRow({ id: 500 + i, suggestion_category_id: cat.id })),
        )

      const result = await service.findSuggestions(1)

      const ids = result.videos.map((v) => v.id)
      expect(ids).toHaveLength(20)
      expect(ids).toEqual(expect.arrayContaining([500, 501, 502, 503, 504, 505]))
      expect(ids).not.toContain(506)
      expect(ids).not.toContain(507)
    })

    it('should split channel and other evenly when no categories exist', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.$queryRaw
        .mockResolvedValueOnce(makeRows(100, 20))
        .mockResolvedValueOnce(makeRows(300, 20))

      const result = await service.findSuggestions(1)

      const ids = result.videos.map((v) => v.id)
      expect(ids).toHaveLength(20)
      expect(ids.filter((id) => id < 200)).toHaveLength(10)
      expect(ids.filter((id) => id >= 300)).toHaveLength(10)
    })

    it('should keep other videos out of the first five suggestions', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.category.findMany.mockResolvedValue([{ id: 5, name: 'A' }])
      prisma.$queryRaw
        .mockResolvedValueOnce(makeRows(100, 20))
        .mockResolvedValueOnce(makeRows(300, 20))
        .mockResolvedValueOnce(makeCatRows(200, 20, 5))

      const result = await service.findSuggestions(1)

      const firstFive = result.videos.slice(0, 5).map((v) => v.id)
      expect(firstFive.every((id) => id < 300)).toBe(true)
    })

    it('should allow other videos in the first five when channel and category are too few', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.$queryRaw
        .mockResolvedValueOnce([makeRawRow({ id: 100 })])
        .mockResolvedValueOnce(makeRows(300, 20))

      const result = await service.findSuggestions(1)

      const ids = result.videos.map((v) => v.id)
      expect(ids).toContain(100)
      expect(ids.slice(0, 5).some((id) => id >= 300)).toBe(true)
    })

    it('mixes the merged suggestions in a stable, non-sorted order', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.$queryRaw.mockResolvedValueOnce(makeRows(100, 5)).mockResolvedValueOnce([])
      const first = (await service.findSuggestions(1)).videos.map((v) => v.id)

      prisma.$queryRaw.mockResolvedValueOnce(makeRows(100, 5)).mockResolvedValueOnce([])
      const second = (await service.findSuggestions(1)).videos.map((v) => v.id)

      expect(new Set(first)).toEqual(new Set([100, 101, 102, 103, 104]))
      expect(first).not.toEqual([100, 101, 102, 103, 104])
      expect(second).toEqual(first)
    })

    it('keeps the remaining order stable when a video is excluded', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.$queryRaw.mockResolvedValueOnce(makeRows(100, 5)).mockResolvedValueOnce([])
      const full = (await service.findSuggestions(1)).videos.map((v) => v.id)

      const dropped = full[2]
      prisma.$queryRaw
        .mockResolvedValueOnce(makeRows(100, 5).filter((r) => r.id !== dropped))
        .mockResolvedValueOnce([])
      const pruned = (await service.findSuggestions(1, { excludeIds: [dropped] })).videos.map(
        (v) => v.id,
      )

      expect(pruned).toEqual(full.filter((id) => id !== dropped))
    })

    it('should exclude queue videos passed through excludeIds', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.$queryRaw.mockResolvedValue([])

      await service.findSuggestions(1, { excludeIds: [7, 8] })

      const sql = prisma.$queryRaw.mock.calls[0][0] as { strings: string[]; values: unknown[] }
      expect(sql.strings.join('')).toContain('NOT IN')
      expect(sql.values).toContain(7)
      expect(sql.values).toContain(8)
    })

    it('should filter to partially watched videos when source is resume', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.$queryRaw.mockResolvedValue([makeRawRow({ id: 2, saved_position: 42 })])

      const result = await service.findSuggestions(1, { source: 'resume' })

      expect(result.videos).toHaveLength(1)
      const sql = prisma.$queryRaw.mock.calls[0][0] as { strings: string[] }
      expect(sql.strings.join('')).toContain('v.saved_position > 0')
      expect(sql.strings.join('')).toContain('v.watched_at IS NULL')
    })

    it('should return resume suggestions for a video without channel', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo({ channel: null, channelId: null }))
      prisma.$queryRaw.mockResolvedValue([makeRawRow({ id: 2, saved_position: 42 })])

      const result = await service.findSuggestions(1, { source: 'resume' })

      expect(result.videos).toHaveLength(1)
    })

    it('should always include partially watched videos in their bucket picks', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.$queryRaw
        .mockResolvedValueOnce([...makeRows(100, 19), makeRawRow({ id: 900, saved_position: 50 })])
        .mockResolvedValueOnce(makeRows(300, 20))

      const result = await service.findSuggestions(1)

      expect(result.videos.map((v) => v.id)).toContain(900)
    })

    it('should cap other-bucket picks per channel', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.category.findMany.mockResolvedValue([{ id: 5, name: 'Tech' }])
      prisma.$queryRaw
        .mockResolvedValueOnce(makeRows(100, 20))
        .mockResolvedValueOnce([
          ...makeRows(300, 10, { channel_id: 20 }),
          ...makeRows(310, 10, { channel_id: 21 }),
        ])
        .mockResolvedValueOnce(makeCatRows(200, 20, 5))

      const result = await service.findSuggestions(1)

      const ids = result.videos.map((v) => v.id)
      expect(ids.filter((id) => id >= 300 && id < 310)).toHaveLength(2)
      expect(ids.filter((id) => id >= 310 && id < 320)).toHaveLength(2)
    })

    it('should exclude hidden videos at the query level', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.$queryRaw.mockResolvedValue([])

      await service.findSuggestions(1)

      const sql = prisma.$queryRaw.mock.calls[0][0] as { strings: string[] }
      expect(sql.strings.join('')).toContain('v.is_hidden = false')
    })

    it('should exclude watched videos when enough fresh ones exist', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.$queryRaw
        .mockResolvedValueOnce([
          ...makeRows(100, 10),
          makeRawRow({ id: 900, watched_at: new Date() }),
        ])
        .mockResolvedValueOnce(makeRows(300, 10))

      const result = await service.findSuggestions(1)

      const ids = result.videos.map((v) => v.id)
      expect(ids).toHaveLength(20)
      expect(ids).not.toContain(900)
    })

    it('should fall back to watched videos when fresh ones run out', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.$queryRaw
        .mockResolvedValueOnce([
          makeRawRow({ id: 100 }),
          makeRawRow({ id: 900, watched_at: new Date() }),
        ])
        .mockResolvedValueOnce([])

      const result = await service.findSuggestions(1)

      const ids = result.videos.map((v) => v.id)
      expect(ids).toHaveLength(2)
      expect(ids).toEqual(expect.arrayContaining([100, 900]))
    })

    it('should set isLiked to false when video is not in likes playlist', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.$queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([makeRawRow()])

      const result = await service.findSuggestions(1)

      expect(result.videos.every((v) => !v.isLiked)).toBe(true)
    })

    it('should set isLiked to true when video is in likes playlist', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      playlists.resolveLikedVideoIds.mockResolvedValue(new Set([2]))
      prisma.$queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([makeRawRow({ id: 2 })])

      const result = await service.findSuggestions(1)

      expect(result.videos[0].isLiked).toBe(true)
    })

    it('should handle source video with no channel', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo({ channel: null, channelId: null }))
      prisma.$queryRaw.mockResolvedValueOnce([makeRawRow()])

      const result = await service.findSuggestions(1)

      expect(result.videos).toHaveLength(1)
    })

    it('should return the source channel and its non-muted categories', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.category.findMany.mockResolvedValue([
        { id: 5, name: 'Tech' },
        { id: 6, name: 'Music' },
      ])
      prisma.$queryRaw.mockResolvedValue([makeRawRow()])

      const result = await service.findSuggestions(1)

      expect(result.channel).toEqual({ id: 10, name: 'Source Channel' })
      expect(result.categories).toEqual([
        { id: 5, name: 'Tech' },
        { id: 6, name: 'Music' },
      ])
      expect(prisma.category.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ muted: false }),
        }),
      )
    })

    it('should return a null channel and no categories for a video without channel', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo({ channel: null, channelId: null }))
      prisma.$queryRaw.mockResolvedValue([])

      const result = await service.findSuggestions(1)

      expect(result.channel).toBeNull()
      expect(result.categories).toEqual([])
      expect(prisma.category.findMany).not.toHaveBeenCalled()
    })

    it('should restrict results to the source channel when source is channel', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.$queryRaw.mockResolvedValue([makeRawRow({ id: 2, channel_id: 10 })])

      const result = await service.findSuggestions(1, { source: 'channel' })

      expect(result.videos).toHaveLength(1)
      const sql = prisma.$queryRaw.mock.calls[0][0] as { strings: string[] }
      expect(sql.strings.join('')).toContain('v.channel_id = ')
    })

    it('should query videos from other channels sharing the category when source is category', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.$queryRaw.mockResolvedValue([makeRawRow({ id: 3, channel_id: 20 })])

      const result = await service.findSuggestions(1, { source: 'category', categoryId: 5 })

      expect(result.videos).toHaveLength(1)
      const sql = prisma.$queryRaw.mock.calls[0][0] as { strings: string[] }
      expect(sql.strings.join('')).toContain('cc.category_id = ')
    })

    it('should return no videos for a source filter when the source video has no channel', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo({ channel: null, channelId: null }))

      const result = await service.findSuggestions(1, { source: 'channel' })

      expect(result.videos).toEqual([])
      expect(prisma.$queryRaw).not.toHaveBeenCalled()
    })
  })
})
