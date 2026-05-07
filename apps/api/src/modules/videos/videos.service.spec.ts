import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ConflictException, NotFoundException } from '@nestjs/common'
import { VideosService } from './videos.service.js'

function createMockPrisma() {
  return {
    video: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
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
})
