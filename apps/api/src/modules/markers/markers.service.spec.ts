import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NotFoundException } from '@nestjs/common'
import { MarkersService } from '@modules/markers/markers.service'

function createMockPrisma() {
  return {
    video: {
      findUnique: vi.fn(),
    },
    marker: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
      update: vi.fn(),
    },
    playlist: {
      findUnique: vi.fn(),
    },
    playlistItem: {
      findMany: vi.fn(),
    },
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

describe('MarkersService', () => {
  let service: MarkersService
  let prisma: ReturnType<typeof createMockPrisma>

  beforeEach(() => {
    prisma = createMockPrisma()
    service = new MarkersService(prisma as never)
  })

  describe('findAllMarkersWithVideos', () => {
    it('should return paginated markers with videos', async () => {
      prisma.marker.count.mockResolvedValue(35)
      prisma.marker.findMany.mockResolvedValue([
        {
          ...makeMarker({ id: 2, videoId: 20 }),
          video: {
            id: 20,
            youtubeId: 'abc12345678',
            channelId: 1,
            channelName: 'Test Channel',
            channelYoutubeUrl: null,
            channelYoutubeId: 'UCtest',
            channelAvatarUrl: null,
            title: 'Marked Video',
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
          },
        },
      ])
      prisma.playlist.findUnique.mockResolvedValue(null)

      const result = await service.findAllMarkersWithVideos({ page: 2, limit: 30 })

      expect(prisma.marker.count).toHaveBeenCalledOnce()
      expect(prisma.marker.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 30, take: 30 }),
      )
      expect(result).toMatchObject({
        page: 2,
        total: 35,
        totalPages: 2,
        markers: [{ id: 2, videoId: 20, video: { title: 'Marked Video' } }],
      })
    })

    it('should search paginated markers in the database', async () => {
      prisma.marker.count.mockResolvedValue(0)
      prisma.marker.findMany.mockResolvedValue([])
      prisma.playlist.findUnique.mockResolvedValue(null)

      await service.findAllMarkersWithVideos({ page: 1, limit: 30, q: 'intro' })

      const where = { note: { contains: 'intro', mode: 'insensitive' } }
      expect(prisma.marker.count).toHaveBeenCalledWith({ where })
      expect(prisma.marker.findMany).toHaveBeenCalledWith(expect.objectContaining({ where }))
    })
  })

  describe('findMarkers', () => {
    it('should return markers for a video ordered by creation date', async () => {
      prisma.video.findUnique.mockResolvedValue({ id: 1 })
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
        orderBy: { createdAt: 'desc' },
      })
    })

    it('should throw NotFoundException if video does not exist', async () => {
      prisma.video.findUnique.mockResolvedValue(null)

      await expect(service.findMarkers(999)).rejects.toThrow(NotFoundException)
    })
  })

  describe('createMarker', () => {
    it('should create a marker with note', async () => {
      prisma.video.findUnique.mockResolvedValue({ id: 1 })
      prisma.marker.create.mockResolvedValue(makeMarker({ note: 'A note', position: 90 }))

      const result = await service.createMarker(1, { position: 90, note: 'A note' })

      expect(result.note).toBe('A note')
      expect(result.position).toBe(90)
      expect(prisma.marker.create).toHaveBeenCalledWith({
        data: { videoId: 1, position: 90, note: 'A note' },
      })
    })

    it('should create a marker with null note when not provided', async () => {
      prisma.video.findUnique.mockResolvedValue({ id: 1 })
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

  describe('updateMarker', () => {
    it('should update a marker note', async () => {
      prisma.marker.findFirst.mockResolvedValue(makeMarker({ id: 10, videoId: 1 }))
      prisma.marker.update.mockResolvedValue(makeMarker({ id: 10, note: 'Updated note' }))

      const result = await service.updateMarker(1, 10, { note: 'Updated note' })

      expect(result.note).toBe('Updated note')
      expect(prisma.marker.update).toHaveBeenCalledWith({
        where: { id: 10 },
        data: { note: 'Updated note' },
      })
    })

    it('should throw NotFoundException if marker does not exist or belong to video', async () => {
      prisma.marker.findFirst.mockResolvedValue(null)

      await expect(service.updateMarker(1, 999, { note: 'New note' })).rejects.toThrow(
        NotFoundException,
      )
    })
  })
})
