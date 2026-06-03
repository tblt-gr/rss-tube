import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConflictException, NotFoundException } from '@nestjs/common'
import { VideosService } from './videos.service.js'

function createMockPrisma() {
  return {
    video: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    videoProgress: {
      upsert: vi.fn(),
    },
    playlist: {
      findUnique: vi.fn(),
    },
    playlistItem: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
      aggregate: vi.fn(),
    },
    $transaction: vi.fn().mockImplementation((queries: Promise<unknown>[]) => Promise.all(queries)),
    $queryRaw: vi.fn(),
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

  beforeEach(() => {
    prisma = createMockPrisma()
    service = new VideosService(prisma as never)
  })

  describe('hide', () => {
    it('should throw NotFoundException if video does not exist', async () => {
      prisma.video.findUnique.mockResolvedValue(null)

      await expect(service.hide(999, true)).rejects.toThrow(NotFoundException)
    })

    it('should update and return the video', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      prisma.videoProgress.upsert.mockResolvedValue({
        userId: 1,
        videoId: 1,
        position: 0,
        isHidden: true,
        watchedAt: null,
      })

      const result = await service.hide(1, true)

      expect(result.isHidden).toBe(true)
      expect(prisma.videoProgress.upsert).toHaveBeenCalledWith({
        where: { userId_videoId: { userId: 1, videoId: 1 } },
        create: { userId: 1, videoId: 1, position: null, isHidden: true },
        update: { isHidden: true },
      })
    })

    it('should return isLiked: false for hidden video update', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      prisma.videoProgress.upsert.mockResolvedValue({
        userId: 1,
        videoId: 1,
        position: 0,
        isHidden: true,
        watchedAt: null,
      })

      const result = await service.hide(1, true)

      expect(result.isLiked).toBe(false)
    })
  })

  describe('findAll', () => {
    it('should order by creation date when sort is createdAt', async () => {
      prisma.playlist.findUnique.mockResolvedValue(null)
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
      prisma.playlist.findUnique.mockResolvedValue({ id: 42 })
      prisma.video.findMany.mockResolvedValue([makeVideo()])
      prisma.video.count.mockResolvedValue(1)
      prisma.playlistItem.findMany.mockResolvedValue([{ videoId: 1 }])

      const result = await service.findAll({ page: 1, limit: 30 })

      expect(result.videos[0].isLiked).toBe(true)
    })

    it('should compute isLiked: false when video is not in likes playlist', async () => {
      prisma.playlist.findUnique.mockResolvedValue({ id: 42 })
      prisma.video.findMany.mockResolvedValue([makeVideo()])
      prisma.video.count.mockResolvedValue(1)
      prisma.playlistItem.findMany.mockResolvedValue([])

      const result = await service.findAll({ page: 1, limit: 30 })

      expect(result.videos[0].isLiked).toBe(false)
    })

    it('should compute isLiked: false when likes playlist does not exist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(null)
      prisma.video.findMany.mockResolvedValue([makeVideo()])
      prisma.video.count.mockResolvedValue(1)

      const result = await service.findAll({ page: 1, limit: 30 })

      expect(result.videos[0].isLiked).toBe(false)
      expect(prisma.playlistItem.findMany).not.toHaveBeenCalled()
    })

    it('should include visible videos detached from unsubscribed channels in the feed', async () => {
      prisma.playlist.findUnique.mockResolvedValue(null)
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
      prisma.playlist.findUnique.mockResolvedValue(null)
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
      prisma.playlist.findUnique.mockResolvedValue(null)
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

  describe('updatePosition', () => {
    it('should throw NotFoundException when video does not exist', async () => {
      prisma.video.findUnique.mockResolvedValue(null)

      await expect(service.updatePosition(999, { position: 100 })).rejects.toThrow(
        NotFoundException,
      )
      expect(prisma.$transaction).not.toHaveBeenCalled()
    })

    it('should throw NotFoundException on FK constraint error (P2003)', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo({ watchedAt: null }))
      const fkError = Object.assign(new Error('FK constraint'), { code: 'P2003' })
      Object.setPrototypeOf(
        fkError,
        (await import('@prisma/client')).Prisma.PrismaClientKnownRequestError.prototype,
      )
      prisma.$transaction.mockRejectedValue(fkError)

      await expect(service.updatePosition(1, { position: 100 })).rejects.toThrow(NotFoundException)
    })

    it('should throw NotFoundException on record-not-found error (P2025)', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo({ watchedAt: null }))
      const notFoundError = Object.assign(new Error('Record not found'), { code: 'P2025' })
      Object.setPrototypeOf(
        notFoundError,
        (await import('@prisma/client')).Prisma.PrismaClientKnownRequestError.prototype,
      )
      prisma.$transaction.mockRejectedValue(notFoundError)

      await expect(service.updatePosition(1, { position: 100 })).rejects.toThrow(NotFoundException)
    })

    it('should upsert VideoProgress with position', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo({ watchedAt: null }))
      prisma.videoProgress.upsert.mockResolvedValue({})
      prisma.video.update.mockResolvedValue({})

      await service.updatePosition(1, { position: 100 })

      expect(prisma.videoProgress.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId_videoId: { userId: 1, videoId: 1 } },
          create: expect.objectContaining({ userId: 1, videoId: 1, position: 100 }),
        }),
      )
    })

    it('should store saved position in VideoProgress', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo({ watchedAt: null }))
      prisma.videoProgress.upsert.mockResolvedValue({})
      prisma.video.update.mockResolvedValue({})

      await service.updatePosition(1, { position: 200, duration: 600 })

      expect(prisma.videoProgress.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({ position: 200 }),
          update: expect.objectContaining({ position: 200 }),
        }),
      )
    })

    it('should write duration to Video when provided', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo({ watchedAt: null }))
      prisma.videoProgress.upsert.mockResolvedValue({})
      prisma.video.update.mockResolvedValue({})

      await service.updatePosition(1, { position: 100, duration: 600 })

      expect(prisma.video.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ duration: 600 }),
        }),
      )
    })

    it('should set watchedAt when position >= duration - 10', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo({ watchedAt: null }))
      prisma.videoProgress.upsert.mockResolvedValue({})
      prisma.video.update.mockResolvedValue({})

      await service.updatePosition(1, { position: 595, duration: 600 })

      expect(prisma.videoProgress.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({ watchedAt: expect.any(Date) }),
        }),
      )
      const videoUpdateCall = prisma.video.update.mock.calls[0][0]
      expect(videoUpdateCall.data.watchedAt).toBeUndefined()
    })

    it('should not set watchedAt when position < duration - 10', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo({ watchedAt: null }))
      prisma.videoProgress.upsert.mockResolvedValue({})
      prisma.video.update.mockResolvedValue({})

      await service.updatePosition(1, { position: 100, duration: 600 })

      expect(prisma.videoProgress.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({ watchedAt: null }),
        }),
      )
      const videoUpdateCall = prisma.video.update.mock.calls[0][0]
      expect(videoUpdateCall.data.watchedAt).toBeUndefined()
    })

    it('should preserve existing watchedAt on VideoProgress when already watched', async () => {
      const originalDate = new Date('2024-01-01')
      prisma.video.findUnique.mockResolvedValue(
        makeVideo({ progress: [{ watchedAt: originalDate }] }),
      )
      prisma.videoProgress.upsert.mockResolvedValue({})
      prisma.video.update.mockResolvedValue({})

      await service.updatePosition(1, { position: 595, duration: 600 })

      expect(prisma.videoProgress.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: expect.objectContaining({ watchedAt: originalDate }),
        }),
      )
    })
  })

  describe('likeVideo', () => {
    it('should add video to likes playlist', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      prisma.playlist.findUnique.mockResolvedValue({ id: 42 })
      prisma.playlistItem.findUnique.mockResolvedValue(null)
      prisma.playlistItem.aggregate.mockResolvedValue({ _max: { position: null } })
      prisma.playlistItem.create.mockResolvedValue({
        id: 1,
        playlistId: 42,
        videoId: 1,
        position: 0,
      })

      await expect(service.likeVideo(1)).resolves.toBeUndefined()
      expect(prisma.playlistItem.create).toHaveBeenCalledWith({
        data: { playlistId: 42, videoId: 1, position: 0 },
      })
    })

    it('should throw NotFoundException when video does not exist', async () => {
      prisma.video.findUnique.mockResolvedValue(null)

      await expect(service.likeVideo(999)).rejects.toThrow(NotFoundException)
    })

    it('should throw NotFoundException when likes playlist does not exist', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      prisma.playlist.findUnique.mockResolvedValue(null)

      await expect(service.likeVideo(1)).rejects.toThrow(NotFoundException)
    })

    it('should throw ConflictException when video is already liked', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      prisma.playlist.findUnique.mockResolvedValue({ id: 42 })
      prisma.playlistItem.findUnique.mockResolvedValue({ id: 99 })

      await expect(service.likeVideo(1)).rejects.toThrow(ConflictException)
    })

    it('should position video after existing items', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      prisma.playlist.findUnique.mockResolvedValue({ id: 42 })
      prisma.playlistItem.findUnique.mockResolvedValue(null)
      prisma.playlistItem.aggregate.mockResolvedValue({ _max: { position: 4 } })
      prisma.playlistItem.create.mockResolvedValue({
        id: 2,
        playlistId: 42,
        videoId: 1,
        position: 5,
      })

      await service.likeVideo(1)

      expect(prisma.playlistItem.create).toHaveBeenCalledWith({
        data: { playlistId: 42, videoId: 1, position: 5 },
      })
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
      prisma.playlist.findUnique.mockResolvedValue({ id: 42 })
      prisma.playlistItem.findMany.mockResolvedValue([])

      const result = await service.findAll({ page: 1, limit: 30, q: 'test' })

      expect(result.total).toBe(1)
      expect(result.videos).toHaveLength(1)
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(2)
      expect(prisma.video.findMany).not.toHaveBeenCalled()
    })

    it('should not use searchVideos when query.q is absent', async () => {
      prisma.playlist.findUnique.mockResolvedValue(null)
      prisma.video.findMany.mockResolvedValue([makeVideo()])
      prisma.video.count.mockResolvedValue(1)

      await service.findAll({ page: 1, limit: 30 })

      expect(prisma.$queryRaw).not.toHaveBeenCalled()
      expect(prisma.video.findMany).toHaveBeenCalled()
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
      prisma.playlist.findUnique.mockResolvedValue(null)

      const result = await service.findAll({ page: 1, limit: 30, q: 'hello' })

      expect(result.total).toBe(42)
      expect(typeof result.total).toBe('number')
    })

    it('should return empty results when search finds no videos', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([{ count: BigInt(0) }])
      prisma.playlist.findUnique.mockResolvedValue(null)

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
      prisma.playlist.findUnique.mockResolvedValue({ id: 42 })
      prisma.playlistItem.findMany.mockResolvedValue([{ videoId: 1 }])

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
      prisma.playlist.findUnique.mockResolvedValue(null)

      const result = await service.findAll({ page: 1, limit: 30, q: 'test' })

      expect(result.videos[0].channelYoutubeId).toBeNull()
      expect(result.videos[0].channelYoutubeUrl).toBeNull()
    })

    it('should order search results by creation date when sort is createdAt', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([{ count: BigInt(0) }])
      prisma.playlist.findUnique.mockResolvedValue(null)

      await service.findAll({ page: 1, limit: 30, q: 'test', sort: 'createdAt' })

      const query = prisma.$queryRaw.mock.calls[0][0] as { strings: string[] }
      expect(query.strings.join('')).toContain('ORDER BY v.created_at DESC')
    })

    it('should include hidden videos in search when requested', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([{ count: BigInt(0) }])
      prisma.playlist.findUnique.mockResolvedValue(null)

      await service.findAll({ page: 1, limit: 30, q: 'test', includeHidden: true })

      const query = prisma.$queryRaw.mock.calls[0][0] as { strings: string[] }
      expect(query.strings.join('')).toContain('OR COALESCE(vp.is_hidden, false) = false')
    })

    it('should join user video progress in the search count query', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([{ count: BigInt(0) }])
      prisma.playlist.findUnique.mockResolvedValue(null)

      await service.findAll({ page: 1, limit: 30, q: 'test' })

      const countQuery = prisma.$queryRaw.mock.calls[1][0] as { strings: string[] }
      expect(countQuery.strings.join('')).toContain('LEFT JOIN video_progress vp')
    })

    it('should include muted channel videos in search when requested', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([{ count: BigInt(0) }])
      prisma.playlist.findUnique.mockResolvedValue(null)

      await service.findAll({ page: 1, limit: 30, q: 'test', includeMuted: true })

      const query = prisma.$queryRaw.mock.calls[0][0] as { strings: string[] }
      expect(query.strings.join('')).toContain('OR c.id IS NULL OR c.muted = false')
    })
  })

  describe('unlikeVideo', () => {
    it('should remove video from likes playlist', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      prisma.playlist.findUnique.mockResolvedValue({ id: 42 })
      prisma.playlistItem.findUnique.mockResolvedValue({ id: 99 })
      prisma.playlistItem.delete.mockResolvedValue({})

      await expect(service.unlikeVideo(1)).resolves.toBeUndefined()
      expect(prisma.playlistItem.delete).toHaveBeenCalledWith({ where: { id: 99 } })
    })

    it('should throw NotFoundException when video does not exist', async () => {
      prisma.video.findUnique.mockResolvedValue(null)

      await expect(service.unlikeVideo(999)).rejects.toThrow(NotFoundException)
    })

    it('should throw NotFoundException when likes playlist does not exist', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      prisma.playlist.findUnique.mockResolvedValue(null)

      await expect(service.unlikeVideo(1)).rejects.toThrow(NotFoundException)
    })

    it('should throw NotFoundException when video is not in likes playlist', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      prisma.playlist.findUnique.mockResolvedValue({ id: 42 })
      prisma.playlistItem.findUnique.mockResolvedValue(null)

      await expect(service.unlikeVideo(1)).rejects.toThrow(NotFoundException)
    })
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
        channel: { id: 10, categoryId: 5 },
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

    it('should throw NotFoundException when source video does not exist', async () => {
      prisma.video.findUnique.mockResolvedValue(null)
      prisma.playlist.findUnique.mockResolvedValue(null)

      await expect(service.findSuggestions(999)).rejects.toThrow(NotFoundException)
    })

    it('should return empty array when no other videos exist', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.playlist.findUnique.mockResolvedValue(null)
      prisma.$queryRaw.mockResolvedValue([])

      const result = await service.findSuggestions(1)

      expect(result.videos).toHaveLength(0)
    })

    it('should exclude the source video itself', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.playlist.findUnique.mockResolvedValue(null)
      prisma.$queryRaw.mockResolvedValue([makeRawRow({ id: 2 })])

      const result = await service.findSuggestions(1)

      const ids = result.videos.map((v) => v.id)
      expect(ids).not.toContain(1)
      expect(ids).toContain(2)
    })

    it('should pass through non-hidden videos from query result', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.playlist.findUnique.mockResolvedValue(null)
      prisma.$queryRaw.mockResolvedValue([makeRawRow({ id: 2, is_hidden: false })])

      const result = await service.findSuggestions(1)

      expect(result.videos.every((v) => !v.isHidden)).toBe(true)
    })

    it('should order by weight: same-channel videos first', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.playlist.findUnique.mockResolvedValue(null)
      prisma.$queryRaw.mockResolvedValue([
        makeRawRow({ id: 2, channel_id: 10, weight: 3 }),
        makeRawRow({ id: 3, channel_id: 20, weight: 1 }),
      ])

      const result = await service.findSuggestions(1)

      expect(result.videos[0].id).toBe(2)
      expect(result.videos[1].id).toBe(3)
    })

    it('should limit to 20 results', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.playlist.findUnique.mockResolvedValue(null)
      const rows = Array.from({ length: 20 }, (_, i) => makeRawRow({ id: i + 2 }))
      prisma.$queryRaw.mockResolvedValue(rows)

      const result = await service.findSuggestions(1)

      expect(result.videos).toHaveLength(20)
    })

    it('should set isLiked to false when video is not in likes playlist', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.playlist.findUnique.mockResolvedValue({ id: 42 })
      prisma.playlistItem.findMany.mockResolvedValue([])
      prisma.$queryRaw.mockResolvedValue([makeRawRow()])

      const result = await service.findSuggestions(1)

      expect(result.videos.every((v) => v.isLiked === false)).toBe(true)
    })

    it('should set isLiked to true when video is in likes playlist', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo())
      prisma.playlist.findUnique.mockResolvedValue({ id: 42 })
      prisma.playlistItem.findMany.mockResolvedValue([{ videoId: 2 }])
      prisma.$queryRaw.mockResolvedValue([makeRawRow({ id: 2 })])

      const result = await service.findSuggestions(1)

      expect(result.videos[0].isLiked).toBe(true)
    })

    it('should handle source video with no channel', async () => {
      prisma.video.findUnique.mockResolvedValue(makeSourceVideo({ channel: null, channelId: null }))
      prisma.playlist.findUnique.mockResolvedValue(null)
      prisma.$queryRaw.mockResolvedValue([makeRawRow()])

      const result = await service.findSuggestions(1)

      expect(result.videos).toHaveLength(1)
    })
  })
})
