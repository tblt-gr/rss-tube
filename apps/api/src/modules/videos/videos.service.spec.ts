import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common'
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
      findFirst: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      delete: vi.fn(),
    },
    videoProgress: {
      upsert: vi.fn(),
    },
    category: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    $transaction: vi.fn().mockImplementation((queries: Promise<unknown>[]) => Promise.all(queries)),
    $queryRaw: vi.fn(),
  }
}

function createMockPlaylists() {
  return {
    addVideoToPlaylist: vi.fn(),
    removeVideoFromPlaylist: vi.fn(),
    resolveLikedVideoIds: vi.fn().mockResolvedValue(new Set<number>()),
    findExistingChannel: vi.fn().mockResolvedValue(null),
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

function makeMetadata(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    title: 'Fresh Title',
    description: 'Fresh description',
    thumbnailUrl: 'https://img',
    publishedAt: new Date('2023-06-01'),
    authorName: 'Fresh Channel',
    channelYoutubeId: 'UCfresh',
    channelYoutubeUrl: 'https://www.youtube.com/channel/UCfresh',
    channelAvatarUrl: 'https://avatar',
    duration: 321,
    viewCount: 1000,
    ...overrides,
  }
}

describe('VideosService', () => {
  let service: VideosService
  let prisma: ReturnType<typeof createMockPrisma>
  let playlists: ReturnType<typeof createMockPlaylists>
  let youtube: ReturnType<typeof createMockYoutube>
  let events: {
    emitVideosMetadataProgress: ReturnType<typeof vi.fn>
    emitVideosMetadataComplete: ReturnType<typeof vi.fn>
  }
  let configService: { get: ReturnType<typeof vi.fn> }

  beforeEach(() => {
    prisma = createMockPrisma()
    playlists = createMockPlaylists()
    youtube = createMockYoutube()
    events = {
      emitVideosMetadataProgress: vi.fn(),
      emitVideosMetadataComplete: vi.fn(),
    }
    configService = {
      get: vi.fn((key: string) => {
        if (key === 'GOOGLE_API_KEY') return 'test-key'
        if (key === 'CHANNEL_METADATA_CONCURRENCY') return 2
        if (key === 'CHANNEL_METADATA_DELAY_MS') return 0
        return undefined
      }),
    }
    service = new VideosService(
      prisma as never,
      playlists as never,
      youtube as never,
      events as never,
      configService as never,
    )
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

  describe('materializeExternalVideo', () => {
    it('should throw BadRequestException for an invalid youtube id', async () => {
      await expect(service.materializeExternalVideo('bad')).rejects.toThrow(BadRequestException)
      expect(prisma.video.create).not.toHaveBeenCalled()
    })

    it('should return the existing video without creating a new one', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo({ id: 42 }))

      const result = await service.materializeExternalVideo('abc12345678')

      expect(result).toMatchObject({ id: 42 })
      expect(result.isEphemeral).toBeUndefined()
      expect(prisma.video.create).not.toHaveBeenCalled()
    })

    it('should create a hidden video when none exists', async () => {
      prisma.video.findUnique.mockResolvedValue(null)
      youtube.fetchVideoMetadata.mockResolvedValue({
        title: 'External Video',
        description: null,
        thumbnailUrl: 'https://img',
        publishedAt: new Date('2024-05-01'),
        authorName: 'Ext Channel',
        channelYoutubeId: 'UCext',
        channelYoutubeUrl: null,
        channelAvatarUrl: null,
      })
      prisma.video.create.mockResolvedValue(makeVideo({ id: 7, isHidden: true, channel: null }))

      const result = await service.materializeExternalVideo('abc12345678')

      expect(result).toMatchObject({ id: 7 })
      expect(prisma.video.create).toHaveBeenCalledOnce()
      expect(prisma.video.create.mock.calls[0][0].data).toMatchObject({
        youtubeId: 'abc12345678',
        isHidden: true,
      })
    })
  })

  describe('hide', () => {
    it('should throw NotFoundException if video does not exist', async () => {
      prisma.video.findUnique.mockResolvedValue(null)

      await expect(service.hide(999, true)).rejects.toThrow(NotFoundException)
    })

    it('should update and return the video', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      prisma.video.update.mockResolvedValue(makeVideo({ isHidden: true }))

      const result = await service.hide(1, true)

      expect(result.isHidden).toBe(true)
      expect(prisma.video.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { isHidden: true },
        include: { channel: { select: { name: true, youtubeId: true, avatarUrl: true } } },
      })
    })

    it('should return isLiked: false for hidden video update', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      prisma.video.update.mockResolvedValue(makeVideo({ isHidden: true }))

      const result = await service.hide(1, true)

      expect(result.isLiked).toBe(false)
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
          where: { videoId: 1 },
          create: expect.objectContaining({ videoId: 1, position: 100 }),
        }),
      )
    })

    it('should update Video.savedPosition', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo({ watchedAt: null }))
      prisma.videoProgress.upsert.mockResolvedValue({})
      prisma.video.update.mockResolvedValue({})

      await service.updatePosition(1, { position: 200, duration: 600 })

      expect(prisma.video.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 1 },
          data: expect.objectContaining({ savedPosition: 200 }),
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
      expect(prisma.video.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ watchedAt: expect.any(Date) }),
        }),
      )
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

    it('should preserve existing watchedAt on Video when already watched', async () => {
      const originalDate = new Date('2024-01-01')
      prisma.video.findUnique.mockResolvedValue(makeVideo({ watchedAt: originalDate }))
      prisma.videoProgress.upsert.mockResolvedValue({})
      prisma.video.update.mockResolvedValue({})

      await service.updatePosition(1, { position: 595, duration: 600 })

      expect(prisma.video.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ watchedAt: originalDate }),
        }),
      )
    })
  })

  describe('likeVideo', () => {
    it('should add video to likes playlist', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      playlists.addVideoToPlaylist.mockResolvedValue(undefined)

      await expect(service.likeVideo(1)).resolves.toBeUndefined()
      expect(playlists.addVideoToPlaylist).toHaveBeenCalledWith('like', 1)
    })

    it('should throw NotFoundException when video does not exist', async () => {
      prisma.video.findUnique.mockResolvedValue(null)

      await expect(service.likeVideo(999)).rejects.toThrow(NotFoundException)
    })

    it('should throw NotFoundException when likes playlist does not exist', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      playlists.addVideoToPlaylist.mockRejectedValue(new NotFoundException())

      await expect(service.likeVideo(1)).rejects.toThrow(NotFoundException)
    })

    it('should throw ConflictException when video is already liked', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      playlists.addVideoToPlaylist.mockRejectedValue(new ConflictException())

      await expect(service.likeVideo(1)).rejects.toThrow(ConflictException)
    })

    it('should position video after existing items', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      playlists.addVideoToPlaylist.mockResolvedValue(undefined)

      await service.likeVideo(1)

      expect(playlists.addVideoToPlaylist).toHaveBeenCalledWith('like', 1)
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

  describe('unlikeVideo', () => {
    it('should remove video from likes playlist', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      playlists.removeVideoFromPlaylist.mockResolvedValue(undefined)

      await expect(service.unlikeVideo(1)).resolves.toBeUndefined()
      expect(playlists.removeVideoFromPlaylist).toHaveBeenCalledWith('like', 1)
    })

    it('should throw NotFoundException when video does not exist', async () => {
      prisma.video.findUnique.mockResolvedValue(null)

      await expect(service.unlikeVideo(999)).rejects.toThrow(NotFoundException)
    })

    it('should throw NotFoundException when likes playlist does not exist', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      playlists.removeVideoFromPlaylist.mockRejectedValue(new NotFoundException())

      await expect(service.unlikeVideo(1)).rejects.toThrow(NotFoundException)
    })

    it('should throw NotFoundException when video is not in likes playlist', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      playlists.removeVideoFromPlaylist.mockRejectedValue(new NotFoundException())

      await expect(service.unlikeVideo(1)).rejects.toThrow(NotFoundException)
    })
  })

  describe('delete', () => {
    it('should delete the video from the database', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      prisma.video.delete.mockResolvedValue(makeVideo())

      await service.delete(1)

      expect(prisma.video.delete).toHaveBeenCalledWith({ where: { id: 1 } })
    })

    it('should throw NotFoundException when video does not exist', async () => {
      prisma.video.findUnique.mockResolvedValue(null)

      await expect(service.delete(1)).rejects.toThrow(NotFoundException)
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

  describe('backfillExternalMetadata', () => {
    it('should skip and emit an empty completion when GOOGLE_API_KEY is not configured', async () => {
      configService.get.mockImplementation((key: string) =>
        key === 'GOOGLE_API_KEY' ? undefined : 0,
      )

      await service.backfillExternalMetadata()

      expect(prisma.video.findMany).not.toHaveBeenCalled()
      expect(youtube.fetchVideoMetadata).not.toHaveBeenCalled()
      expect(events.emitVideosMetadataComplete).toHaveBeenCalledWith(0, 0)
    })

    it('should refresh targeted videos and emit completion counts', async () => {
      prisma.video.findMany.mockResolvedValue([
        { id: 1, youtubeId: 'v1', channelId: 5, title: 'A' },
        { id: 2, youtubeId: 'v2', channelId: null, title: 'B' },
      ])
      youtube.fetchVideoMetadata.mockResolvedValue(makeMetadata())
      playlists.findExistingChannel.mockResolvedValue(9)
      prisma.video.update.mockResolvedValue({})

      await service.backfillExternalMetadata()

      expect(youtube.fetchVideoMetadata).toHaveBeenCalledTimes(2)
      expect(prisma.video.update).toHaveBeenCalledTimes(2)
      expect(playlists.findExistingChannel).toHaveBeenCalledTimes(1)
      expect(prisma.video.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: expect.objectContaining({
          channelId: 5,
          title: 'Fresh Title',
          description: 'Fresh description',
          duration: 321,
          viewCount: 1000,
        }),
      })
      expect(prisma.video.update).toHaveBeenCalledWith({
        where: { id: 2 },
        data: expect.objectContaining({ channelId: 9 }),
      })
      expect(events.emitVideosMetadataComplete).toHaveBeenCalledWith(2, 0, false)
    })

    it('should count failures without aborting the whole job', async () => {
      prisma.video.findMany.mockResolvedValue([
        { id: 1, youtubeId: 'v1', channelId: 5, title: 'A' },
        { id: 2, youtubeId: 'v2', channelId: 5, title: 'B' },
      ])
      youtube.fetchVideoMetadata
        .mockResolvedValueOnce(makeMetadata())
        .mockRejectedValueOnce(new Error('boom'))
      prisma.video.update.mockResolvedValue({})

      await service.backfillExternalMetadata()

      expect(prisma.video.update).toHaveBeenCalledTimes(1)
      expect(events.emitVideosMetadataComplete).toHaveBeenCalledWith(1, 1, false)
    })

    it('should finish the in-flight video and skip the rest when cancelled', async () => {
      configService.get.mockImplementation((key: string) =>
        key === 'GOOGLE_API_KEY' ? 'test-key' : key === 'CHANNEL_METADATA_CONCURRENCY' ? 1 : 0,
      )
      prisma.video.findMany.mockResolvedValue([
        { id: 1, youtubeId: 'v1', channelId: 5, title: 'A' },
        { id: 2, youtubeId: 'v2', channelId: 5, title: 'B' },
      ])
      youtube.fetchVideoMetadata.mockResolvedValue(makeMetadata())
      prisma.video.update.mockImplementationOnce(() => {
        service.cancelBackfillExternalMetadata()
        return Promise.resolve({})
      })

      await service.backfillExternalMetadata()

      expect(prisma.video.update).toHaveBeenCalledTimes(1)
      expect(events.emitVideosMetadataComplete).toHaveBeenCalledWith(1, 0, true)
    })

    it('should ignore a cancel request when no backfill is running', () => {
      expect(() => service.cancelBackfillExternalMetadata()).not.toThrow()
      expect(events.emitVideosMetadataComplete).not.toHaveBeenCalled()
    })

    it('should skip a concurrent run while one is already in progress', async () => {
      let resolveFetch: (value: unknown) => void = () => {}
      prisma.video.findMany.mockResolvedValue([
        { id: 1, youtubeId: 'v1', channelId: 5, title: 'A' },
      ])
      youtube.fetchVideoMetadata.mockReturnValue(
        new Promise((resolve) => {
          resolveFetch = resolve
        }),
      )
      prisma.video.update.mockResolvedValue({})

      const first = service.backfillExternalMetadata()
      await service.backfillExternalMetadata()

      expect(prisma.video.findMany).toHaveBeenCalledTimes(1)

      resolveFetch(makeMetadata())
      await first
    })
  })
})
