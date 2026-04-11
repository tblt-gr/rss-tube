import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NotFoundException } from '@nestjs/common'
import { VideosService } from './videos.service.js'

function createMockPrisma() {
  return {
    video: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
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
  })
})
