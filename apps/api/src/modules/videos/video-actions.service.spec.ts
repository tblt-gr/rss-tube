import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common'
import { VideoActionsService } from '@modules/videos/video-actions.service'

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
    settings: {
      findUnique: vi.fn().mockResolvedValue({ hideWatchedGlobal: false }),
    },
    $transaction: vi.fn().mockImplementation((queries: Promise<unknown>[]) => Promise.all(queries)),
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

describe('VideoActionsService', () => {
  let service: VideoActionsService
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
    service = new VideoActionsService(
      prisma as never,
      playlists as never,
      youtube as never,
      events as never,
      configService as never,
    )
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

    it('should clear watchedAt and savedPosition when unhiding with hideWatchedGlobal on', async () => {
      prisma.settings.findUnique.mockResolvedValue({ hideWatchedGlobal: true })
      prisma.video.findUnique.mockResolvedValue(makeVideo({ isHidden: true }))
      prisma.video.update.mockResolvedValue(makeVideo())

      await service.hide(1, false)

      expect(prisma.video.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { isHidden: false, watchedAt: null, savedPosition: null },
        }),
      )
    })

    it('should keep watchedAt when unhiding with hideWatchedGlobal off', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo({ isHidden: true }))
      prisma.video.update.mockResolvedValue(makeVideo())

      await service.hide(1, false)

      expect(prisma.video.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { isHidden: false } }),
      )
    })

    it('should not clear watchedAt when hiding', async () => {
      prisma.settings.findUnique.mockResolvedValue({ hideWatchedGlobal: true })
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      prisma.video.update.mockResolvedValue(makeVideo({ isHidden: true }))

      await service.hide(1, true)

      expect(prisma.video.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { isHidden: true } }),
      )
    })

    it('should return isLiked: false for hidden video update', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      prisma.video.update.mockResolvedValue(makeVideo({ isHidden: true }))

      const result = await service.hide(1, true)

      expect(result.isLiked).toBe(false)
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

    it('should throw NotFoundException on record-not-found error (P2025)', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo({ watchedAt: null }))
      const notFoundError = Object.assign(new Error('Record not found'), { code: 'P2025' })
      Object.setPrototypeOf(
        notFoundError,
        (await import('@prisma/client')).Prisma.PrismaClientKnownRequestError.prototype,
      )
      prisma.video.update.mockRejectedValue(notFoundError)

      await expect(service.updatePosition(1, { position: 100 })).rejects.toThrow(NotFoundException)
    })

    it('should write the position with a single update on Video', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo({ watchedAt: null }))
      prisma.video.update.mockResolvedValue({})

      await service.updatePosition(1, { position: 100 })

      expect(prisma.video.update).toHaveBeenCalledTimes(1)
      expect(prisma.video.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 1 },
          data: expect.objectContaining({ savedPosition: 100 }),
        }),
      )
      expect(prisma.$transaction).not.toHaveBeenCalled()
    })

    it('should update Video.savedPosition', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo({ watchedAt: null }))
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
      prisma.video.update.mockResolvedValue({})

      await service.updatePosition(1, { position: 595, duration: 600 })

      expect(prisma.video.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ watchedAt: expect.any(Date) }),
        }),
      )
    })

    it('should not set watchedAt when position < duration - 10', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo({ watchedAt: null }))
      prisma.video.update.mockResolvedValue({})

      await service.updatePosition(1, { position: 100, duration: 600 })

      const videoUpdateCall = prisma.video.update.mock.calls[0][0]
      expect(videoUpdateCall.data.watchedAt).toBeUndefined()
    })

    it('should preserve existing watchedAt on Video when already watched', async () => {
      const originalDate = new Date('2024-01-01')
      prisma.video.findUnique.mockResolvedValue(makeVideo({ watchedAt: originalDate }))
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
