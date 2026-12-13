import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BadRequestException } from '@nestjs/common'
import { VideosService } from '@modules/videos/videos.service'

function createMockYoutube() {
  return {
    fetchVideoMetadata: vi.fn(),
  }
}

function createMockPrisma() {
  return {
    video: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    $queryRaw: vi.fn(),
  }
}

function createMockPlaylists() {
  return {
    resolveLikedVideoIds: vi.fn().mockResolvedValue(new Set<number>()),
  }
}

function makeVideo(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 1,
    youtubeId: 'abc12345678',
    channelId: 1,
    channelName: 'Test Channel',
    channelAvatarUrl: null,
    title: 'Test Video',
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
    channel: { name: 'Test Channel', youtubeId: 'UCtest', avatarUrl: null },
    ...overrides,
  }
}

describe('VideosService', () => {
  let service: VideosService
  let prisma: ReturnType<typeof createMockPrisma>
  let playlists: ReturnType<typeof createMockPlaylists>
  let youtube: ReturnType<typeof createMockYoutube>

  beforeEach(() => {
    prisma = createMockPrisma()
    playlists = createMockPlaylists()
    youtube = createMockYoutube()
    service = new VideosService(prisma as never, playlists as never, youtube as never)
  })

  describe('getExternalVideoMetadata', () => {
    it('should throw BadRequestException for an invalid youtube id', async () => {
      await expect(service.getExternalVideoMetadata('not-an-id')).rejects.toThrow(
        BadRequestException,
      )
      expect(youtube.fetchVideoMetadata).not.toHaveBeenCalled()
    })

    it('should return an ephemeral dto without any prisma write', async () => {
      youtube.fetchVideoMetadata.mockResolvedValue({
        title: 'External Video',
        description: 'desc',
        thumbnailUrl: 'https://img',
        publishedAt: new Date('2024-05-01'),
        authorName: 'Ext Channel',
        channelYoutubeId: 'UCext',
        channelYoutubeUrl: 'https://www.youtube.com/channel/UCext',
        channelAvatarUrl: null,
      })

      const result = await service.getExternalVideoMetadata('abc12345678')

      expect(result).toMatchObject({
        id: -1,
        youtubeId: 'abc12345678',
        title: 'External Video',
        channelName: 'Ext Channel',
        isEphemeral: true,
      })
      expect(prisma.video.create).not.toHaveBeenCalled()
      expect(prisma.video.update).not.toHaveBeenCalled()
    })

    it('should return the persisted video normally when it already exists', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo({ id: 99 }))

      const result = await service.getExternalVideoMetadata('abc12345678')

      expect(result).toMatchObject({ id: 99 })
      expect(result.isEphemeral).toBeUndefined()
      expect(youtube.fetchVideoMetadata).not.toHaveBeenCalled()
    })
  })

  describe('findAll', () => {
    it('should order by creation date when sort is createdAt', async () => {
      prisma.video.findMany.mockResolvedValue([])
      prisma.video.count.mockResolvedValue(0)

      await service.findAll({ page: 1, limit: 10, sort: 'createdAt' })

      expect(prisma.video.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { createdAt: 'desc' },
          take: 10,
        }),
      )
    })

    it('should compute isLiked: true when video is in likes playlist', async () => {
      playlists.resolveLikedVideoIds.mockResolvedValue(new Set([1]))
      prisma.video.findMany.mockResolvedValue([makeVideo()])
      prisma.video.count.mockResolvedValue(1)

      const result = await service.findAll({ page: 1, limit: 30 })

      expect(result.videos[0].isLiked).toBe(true)
    })

    it('should present watched videos as hidden when hideWatched and includeHidden are set', async () => {
      prisma.video.findMany.mockResolvedValue([
        makeVideo({ id: 1, watchedAt: new Date('2024-02-01') }),
        makeVideo({ id: 2 }),
      ])
      prisma.video.count.mockResolvedValue(2)

      const result = await service.findAll({
        page: 1,
        limit: 30,
        hideWatched: true,
        includeHidden: true,
      })

      expect(result.videos.map((v) => v.isHidden)).toEqual([true, false])
    })

    it('should keep isHidden untouched when includeHidden is not set', async () => {
      prisma.video.findMany.mockResolvedValue([makeVideo({ watchedAt: new Date('2024-02-01') })])
      prisma.video.count.mockResolvedValue(1)

      const result = await service.findAll({ page: 1, limit: 30, hideWatched: true })

      expect(result.videos[0].isHidden).toBe(false)
    })

    it('should filter watched videos out when excludeWatched overrides includeHidden', async () => {
      prisma.video.findMany.mockResolvedValue([])
      prisma.video.count.mockResolvedValue(0)

      await service.findAll({ page: 1, limit: 30, includeHidden: true, excludeWatched: true })

      expect(prisma.video.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ watchedAt: null }) }),
      )
    })

    it('should compute isLiked: false when video is not in likes playlist', async () => {
      prisma.video.findMany.mockResolvedValue([makeVideo()])
      prisma.video.count.mockResolvedValue(1)

      const result = await service.findAll({ page: 1, limit: 30 })

      expect(result.videos[0].isLiked).toBe(false)
    })

    it('should include visible videos detached from unsubscribed channels in the feed', async () => {
      prisma.video.findMany.mockResolvedValue([
        makeVideo({
          channelId: null,
          channel: null,
          channelYoutubeId: 'UCdetached',
          channelName: 'Detached Channel',
        }),
      ])
      prisma.video.count.mockResolvedValue(1)

      const result = await service.findAll({ page: 1, limit: 30 })

      expect(result.total).toBe(1)
      expect(result.videos[0].channelId).toBeNull()
      expect(prisma.video.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [{ channelId: null }, { channel: { muted: false } }],
          }),
        }),
      )
    })

    it('should include hidden videos when requested', async () => {
      prisma.video.findMany.mockResolvedValue([makeVideo({ isHidden: true })])
      prisma.video.count.mockResolvedValue(1)

      const result = await service.findAll({ page: 1, limit: 30, includeHidden: true })

      expect(result.videos[0].isHidden).toBe(true)
      expect(prisma.video.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.not.objectContaining({ isHidden: false }),
        }),
      )
    })

    it('should include videos from muted channels when requested', async () => {
      prisma.video.findMany.mockResolvedValue([makeVideo()])
      prisma.video.count.mockResolvedValue(1)

      await service.findAll({ page: 1, limit: 30, channelId: 1, includeMuted: true })

      expect(prisma.video.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.not.objectContaining({
            OR: [{ channelId: null }, { channel: { muted: false } }],
          }),
        }),
      )
    })
  })

  describe('count', () => {
    it('should count visible videos of unmuted channels only', async () => {
      prisma.video.count.mockResolvedValue(1128)

      const result = await service.count({})

      expect(result).toEqual({ total: 1128 })
      expect(prisma.video.count).toHaveBeenCalledWith({
        where: {
          OR: [{ channelId: null }, { channel: { muted: false } }],
          isHidden: false,
          channelId: { not: null },
        },
      })
      expect(prisma.video.findMany).not.toHaveBeenCalled()
    })

    it('should exclude watched videos when hideWatched is set', async () => {
      prisma.video.count.mockResolvedValue(3)

      await service.count({ hideWatched: true })

      expect(prisma.video.count).toHaveBeenCalledWith({
        where: {
          OR: [{ channelId: null }, { channel: { muted: false } }],
          isHidden: false,
          watchedAt: null,
          channelId: { not: null },
        },
      })
    })

    it('should count search matches without fetching rows', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([{ count: BigInt(7) }])

      const result = await service.count({ q: 'garden' })

      expect(result).toEqual({ total: 7 })
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1)
      expect(prisma.video.count).not.toHaveBeenCalled()
    })

    it('should return zero when the search query has no usable token', async () => {
      const result = await service.count({ q: '!!!' })

      expect(result).toEqual({ total: 0 })
      expect(prisma.$queryRaw).not.toHaveBeenCalled()
    })
  })

  describe('findAll with search query', () => {
    it('should use searchVideos when query.q is provided', async () => {
      const videoRow = {
        ...makeVideo(),
        rank: 0.5,
        channel_id: 1,
        youtube_id: 'abc12345678',
        channel_name: 'Test Channel',
        channel_avatar_url: null,
        channel_youtube_id: 'UCtest',
        thumbnail_url: null,
        published_at: new Date('2024-01-01'),
        is_hidden: false,
        is_short: false,
        is_live: false,
        watched_at: null,
        saved_position: null,
        created_at: new Date('2024-01-01'),
      }
      prisma.$queryRaw
        .mockResolvedValueOnce([videoRow])
        .mockResolvedValueOnce([{ count: BigInt(1) }])

      const result = await service.findAll({ page: 1, limit: 30, q: 'test' })

      expect(result.total).toBe(1)
      expect(result.videos).toHaveLength(1)
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(2)
      expect(prisma.video.findMany).not.toHaveBeenCalled()
    })

    it('should not use searchVideos when query.q is absent', async () => {
      prisma.video.findMany.mockResolvedValue([makeVideo()])
      prisma.video.count.mockResolvedValue(1)

      await service.findAll({ page: 1, limit: 30 })

      expect(prisma.$queryRaw).not.toHaveBeenCalled()
      expect(prisma.video.findMany).toHaveBeenCalled()
    })

    it('should restrict search to feed videos attached to a channel', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([{ count: BigInt(0) }])

      await service.findAll({ page: 1, limit: 30, q: 'test' })

      const sql = prisma.$queryRaw.mock.calls[0][0] as { strings: string[] }
      expect(sql.strings.join('')).toContain('v.channel_id IS NOT NULL')
    })

    it('should coerce BigInt total from count query', async () => {
      const videoRow = {
        ...makeVideo(),
        rank: 0.9,
        channel_id: 1,
        youtube_id: 'abc12345678',
        channel_name: 'Test Channel',
        channel_avatar_url: null,
        channel_youtube_id: 'UCtest',
        thumbnail_url: null,
        published_at: new Date('2024-01-01'),
        is_hidden: false,
        is_short: false,
        is_live: false,
        watched_at: null,
        saved_position: null,
        created_at: new Date('2024-01-01'),
      }
      prisma.$queryRaw
        .mockResolvedValueOnce([videoRow])
        .mockResolvedValueOnce([{ count: BigInt(42) }])

      const result = await service.findAll({ page: 1, limit: 30, q: 'hello' })

      expect(result.total).toBe(42)
      expect(typeof result.total).toBe('number')
    })

    it('should return empty results when search finds no videos', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([{ count: BigInt(0) }])

      const result = await service.findAll({ page: 1, limit: 30, q: 'noresults' })

      expect(result.videos).toHaveLength(0)
      expect(result.total).toBe(0)
      expect(result.totalPages).toBe(0)
    })

    it('should return empty results when search query contains only punctuation', async () => {
      const result = await service.findAll({ page: 2, limit: 30, q: '!!!' })

      expect(result).toEqual({
        videos: [],
        total: 0,
        page: 2,
        limit: 30,
        totalPages: 0,
      })
      expect(prisma.$queryRaw).not.toHaveBeenCalled()
    })

    it('should mark search results as liked when video is in likes playlist', async () => {
      const videoRow = {
        ...makeVideo(),
        rank: 0.5,
        channel_id: 1,
        youtube_id: 'abc12345678',
        channel_name: 'Test Channel',
        channel_avatar_url: null,
        channel_youtube_id: 'UCtest',
        thumbnail_url: null,
        published_at: new Date('2024-01-01'),
        is_hidden: false,
        is_short: false,
        is_live: false,
        watched_at: null,
        saved_position: null,
        created_at: new Date('2024-01-01'),
      }
      prisma.$queryRaw
        .mockResolvedValueOnce([videoRow])
        .mockResolvedValueOnce([{ count: BigInt(1) }])
      playlists.resolveLikedVideoIds.mockResolvedValue(new Set([1]))

      const result = await service.findAll({ page: 1, limit: 30, q: 'test' })

      expect(result.videos[0].isLiked).toBe(true)
    })

    it('should return null channel fields when channel_youtube_id is empty string', async () => {
      const videoRow = {
        ...makeVideo(),
        rank: 0.5,
        channel_id: 1,
        youtube_id: 'abc12345678',
        channel_name: 'Test Channel',
        channel_avatar_url: null,
        channel_youtube_id: '',
        thumbnail_url: null,
        published_at: new Date('2024-01-01'),
        is_hidden: false,
        is_short: false,
        is_live: false,
        watched_at: null,
        saved_position: null,
        created_at: new Date('2024-01-01'),
      }
      prisma.$queryRaw
        .mockResolvedValueOnce([videoRow])
        .mockResolvedValueOnce([{ count: BigInt(1) }])

      const result = await service.findAll({ page: 1, limit: 30, q: 'test' })

      expect(result.videos[0].channelYoutubeId).toBeNull()
      expect(result.videos[0].channelYoutubeUrl).toBeNull()
    })

    it('should order search results by creation date when sort is createdAt', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([{ count: BigInt(0) }])

      await service.findAll({ page: 1, limit: 30, q: 'test', sort: 'createdAt' })

      const query = prisma.$queryRaw.mock.calls[0][0] as { strings: string[] }
      expect(query.strings.join('')).toContain('ORDER BY v.created_at DESC')
    })

    it('should include hidden videos in search when requested', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([{ count: BigInt(0) }])

      await service.findAll({ page: 1, limit: 30, q: 'test', includeHidden: true })

      const query = prisma.$queryRaw.mock.calls[0][0] as { strings: string[] }
      expect(query.strings.join('')).toContain('OR v.is_hidden = false')
    })

    it('should include muted channel videos in search when requested', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([{ count: BigInt(0) }])

      await service.findAll({ page: 1, limit: 30, q: 'test', includeMuted: true })

      const query = prisma.$queryRaw.mock.calls[0][0] as { strings: string[] }
      expect(query.strings.join('')).toContain('OR c.id IS NULL OR c.muted = false')
    })
  })
})
