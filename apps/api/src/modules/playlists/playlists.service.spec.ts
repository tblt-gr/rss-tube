import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ConflictException, NotFoundException } from '@nestjs/common'
import { PlaylistsService } from './playlists.service.js'

function createMockPrisma() {
  return {
    playlist: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    playlistItem: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
      aggregate: vi.fn(),
    },
    video: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    channel: {
      findFirst: vi.fn(),
      create: vi.fn(),
    },
  }
}

function makePlaylist(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 1,
    name: 'My Playlist',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    items: [],
    ...overrides,
  }
}

function makeVideo(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 10,
    youtubeId: 'abc12345678',
    channelId: 1,
    title: 'Test Video',
    description: 'A test',
    thumbnailUrl: 'https://i3.ytimg.com/vi/abc12345678/mqdefault.jpg',
    publishedAt: new Date('2024-01-15'),
    duration: null,
    isHidden: false,
    isShort: false,
    isLive: false,
    watchedAt: null,
    savedPosition: null,
    createdAt: new Date('2024-01-15'),
    channel: { name: 'Test Channel', rssUrl: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCtest' },
    ...overrides,
  }
}

describe('PlaylistsService', () => {
  let service: PlaylistsService
  let prisma: ReturnType<typeof createMockPrisma>

  beforeEach(() => {
    prisma = createMockPrisma()
    service = new PlaylistsService(prisma as never)
  })

  describe('create', () => {
    it('should create a playlist', async () => {
      prisma.playlist.findFirst.mockResolvedValue(null)
      prisma.playlist.create.mockResolvedValue(makePlaylist())

      const result = await service.create({ name: 'My Playlist' })

      expect(result.name).toBe('My Playlist')
      expect(result.videoCount).toBe(0)
    })

    it('should throw ConflictException if name already exists', async () => {
      prisma.playlist.findFirst.mockResolvedValue(makePlaylist())

      await expect(service.create({ name: 'My Playlist' })).rejects.toThrow(ConflictException)
    })
  })

  describe('findAll', () => {
    it('should return all playlists with video counts', async () => {
      prisma.playlist.findMany.mockResolvedValue([
        {
          id: 1,
          name: 'Playlist A',
          createdAt: new Date('2024-01-01'),
          updatedAt: new Date('2024-01-01'),
          _count: { items: 3 },
        },
        {
          id: 2,
          name: 'Playlist B',
          createdAt: new Date('2024-02-01'),
          updatedAt: new Date('2024-02-01'),
          _count: { items: 0 },
        },
      ])

      const result = await service.findAll()

      expect(result).toHaveLength(2)
      expect(result[0].videoCount).toBe(3)
      expect(result[1].videoCount).toBe(0)
    })
  })

  describe('findOne', () => {
    it('should return a playlist with videos', async () => {
      prisma.playlist.findUnique.mockResolvedValue({
        ...makePlaylist(),
        items: [
          {
            id: 1,
            playlistId: 1,
            videoId: 10,
            position: 0,
            addedAt: new Date('2024-01-02'),
            video: makeVideo(),
          },
        ],
      })

      const result = await service.findOne(1)

      expect(result.id).toBe(1)
      expect(result.videos).toHaveLength(1)
      expect(result.videos[0].video.title).toBe('Test Video')
    })

    it('should throw NotFoundException if playlist does not exist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(null)

      await expect(service.findOne(999)).rejects.toThrow(NotFoundException)
    })
  })

  describe('remove', () => {
    it('should delete a playlist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.playlist.delete.mockResolvedValue(makePlaylist())

      await expect(service.remove(1)).resolves.toBeUndefined()
      expect(prisma.playlist.delete).toHaveBeenCalledWith({ where: { id: 1 } })
    })

    it('should throw NotFoundException if playlist does not exist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(null)

      await expect(service.remove(999)).rejects.toThrow(NotFoundException)
    })
  })

  describe('addVideo', () => {
    it('should add a video to a playlist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      prisma.playlistItem.findUnique.mockResolvedValue(null)
      prisma.playlistItem.aggregate.mockResolvedValue({ _max: { position: null } })
      prisma.playlistItem.create.mockResolvedValue({
        id: 1,
        playlistId: 1,
        videoId: 10,
        position: 0,
        addedAt: new Date('2024-01-02'),
      })

      const result = await service.addVideo(1, 10)

      expect(result.playlistItem.position).toBe(0)
      expect(result.video.id).toBe(10)
    })

    it('should assign position after last item', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      prisma.playlistItem.findUnique.mockResolvedValue(null)
      prisma.playlistItem.aggregate.mockResolvedValue({ _max: { position: 5 } })
      prisma.playlistItem.create.mockResolvedValue({
        id: 2,
        playlistId: 1,
        videoId: 10,
        position: 6,
        addedAt: new Date('2024-01-02'),
      })

      const result = await service.addVideo(1, 10)

      expect(prisma.playlistItem.create).toHaveBeenCalledWith({
        data: { playlistId: 1, videoId: 10, position: 6 },
      })
      expect(result.playlistItem.position).toBe(6)
    })

    it('should throw ConflictException if video is already in playlist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.video.findUnique.mockResolvedValue(makeVideo())
      prisma.playlistItem.findUnique.mockResolvedValue({ id: 1 })

      await expect(service.addVideo(1, 10)).rejects.toThrow(ConflictException)
    })

    it('should throw NotFoundException if playlist does not exist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(null)

      await expect(service.addVideo(999, 10)).rejects.toThrow(NotFoundException)
    })

    it('should throw NotFoundException if video does not exist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.video.findUnique.mockResolvedValue(null)

      await expect(service.addVideo(1, 999)).rejects.toThrow(NotFoundException)
    })
  })

  describe('removeVideo', () => {
    it('should remove a video from a playlist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.playlistItem.findUnique.mockResolvedValue({ id: 1 })
      prisma.playlistItem.delete.mockResolvedValue({})

      await expect(service.removeVideo(1, 10)).resolves.toBeUndefined()
    })

    it('should throw NotFoundException if video is not in playlist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())
      prisma.playlistItem.findUnique.mockResolvedValue(null)

      await expect(service.removeVideo(1, 10)).rejects.toThrow(NotFoundException)
    })
  })

})
