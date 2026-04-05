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
    marker: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
    },
  }
}

function makeVideo(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 1,
    youtubeId: 'abc12345678',
    channelId: 1,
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
    channel: { name: 'Test Channel', rssUrl: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCtest' },
    ...overrides,
  }
}

function makeMarker(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 10,
    videoId: 1,
    position: 120,
    note: null,
    createdAt: new Date('2024-01-01T00:00:00Z'),
    ...overrides,
  }
}

describe('VideosService — markers', () => {
  let service: VideosService
  let prisma: ReturnType<typeof createMockPrisma>

  beforeEach(() => {
    prisma = createMockPrisma()
    service = new VideosService(prisma as never)
  })

  describe('findMarkers', () => {
    it('should return markers for a video ordered by position', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      prisma.marker.findMany.mockResolvedValue([
        makeMarker({ id: 1, position: 60 }),
        makeMarker({ id: 2, position: 120 }),
      ])

      const result = await service.findMarkers(1)

      expect(result).toHaveLength(2)
      expect(result[0].position).toBe(60)
      expect(result[0].createdAt).toBe('2024-01-01T00:00:00.000Z')
      expect(prisma.marker.findMany).toHaveBeenCalledWith({
        where: { videoId: 1 },
        orderBy: { position: 'asc' },
      })
    })

    it('should throw NotFoundException if video does not exist', async () => {
      prisma.video.findUnique.mockResolvedValue(null)

      await expect(service.findMarkers(999)).rejects.toThrow(NotFoundException)
    })
  })

  describe('createMarker', () => {
    it('should create a marker with note', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      prisma.marker.create.mockResolvedValue(makeMarker({ note: 'A note', position: 90 }))

      const result = await service.createMarker(1, { position: 90, note: 'A note' })

      expect(result.note).toBe('A note')
      expect(result.position).toBe(90)
      expect(prisma.marker.create).toHaveBeenCalledWith({
        data: { videoId: 1, position: 90, note: 'A note' },
      })
    })

    it('should create a marker with null note when not provided', async () => {
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      prisma.marker.create.mockResolvedValue(makeMarker({ note: null }))

      const result = await service.createMarker(1, { position: 120 })

      expect(result.note).toBeNull()
      expect(prisma.marker.create).toHaveBeenCalledWith({
        data: { videoId: 1, position: 120, note: null },
      })
    })

    it('should throw NotFoundException if video does not exist', async () => {
      prisma.video.findUnique.mockResolvedValue(null)

      await expect(service.createMarker(999, { position: 60 })).rejects.toThrow(NotFoundException)
    })
  })

  describe('deleteMarker', () => {
    it('should delete a marker', async () => {
      prisma.marker.findFirst.mockResolvedValue(makeMarker())
      prisma.marker.delete.mockResolvedValue(makeMarker())

      await expect(service.deleteMarker(1, 10)).resolves.toBeUndefined()
      expect(prisma.marker.delete).toHaveBeenCalledWith({ where: { id: 10 } })
    })

    it('should throw NotFoundException if marker does not belong to the video', async () => {
      prisma.marker.findFirst.mockResolvedValue(null)

      await expect(service.deleteMarker(1, 999)).rejects.toThrow(NotFoundException)
    })
  })
})
