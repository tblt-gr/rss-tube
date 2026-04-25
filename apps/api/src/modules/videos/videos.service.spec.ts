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
  }
}

function makeVideo(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 1,
    youtubeId: 'abc12345678',
    channelId: 1,
    channelName: 'Test Channel',
    channelAvatarUrl: null,
    channelYoutubeUrl: null,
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
    channel: { name: 'Test Channel', rssUrl: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCtest', avatarUrl: null },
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
        include: { channel: { select: { name: true, rssUrl: true, avatarUrl: true } } },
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
      prisma.playlistItem.create.mockResolvedValue({ id: 1, playlistId: 42, videoId: 1, position: 0 })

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
      prisma.playlistItem.create.mockResolvedValue({ id: 2, playlistId: 42, videoId: 1, position: 5 })

      await service.likeVideo(1)

      expect(prisma.playlistItem.create).toHaveBeenCalledWith({
        data: { playlistId: 42, videoId: 1, position: 5 },
      })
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
