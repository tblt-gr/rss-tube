import { describe, it, expect, vi, beforeEach } from 'vitest'
import { BadRequestException, NotFoundException } from '@nestjs/common'
import { PlaylistsService } from './playlists.service.js'

function createMockPrisma() {
  return {
    playlist: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    playlistItem: {
      findMany: vi.fn(),
    },
  }
}

function makePlaylist(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 1,
    name: 'Test Playlist',
    isDefault: false,
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    _count: { items: 0 },
    items: [],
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

  describe('onModuleInit', () => {
    it('should create default playlist if none exists', async () => {
      prisma.playlist.findFirst.mockResolvedValue(null)
      prisma.playlist.create.mockResolvedValue(makePlaylist({ isDefault: true }))

      await service.onModuleInit()

      expect(prisma.playlist.create).toHaveBeenCalledWith({
        data: { name: 'À regarder plus tard', isDefault: true },
      })
    })

    it('should not create default playlist if one exists', async () => {
      prisma.playlist.findFirst.mockResolvedValue(makePlaylist({ isDefault: true }))

      await service.onModuleInit()

      expect(prisma.playlist.create).not.toHaveBeenCalled()
    })
  })

  describe('create', () => {
    it('should create a playlist', async () => {
      const created = makePlaylist({ name: 'New Playlist' })
      prisma.playlist.findUnique.mockResolvedValue(null)
      prisma.playlist.create.mockResolvedValue(created)

      const result = await service.create({ name: 'New Playlist' })

      expect(result.name).toBe('New Playlist')
      expect(result.isDefault).toBe(false)
    })

    it('should throw BadRequestException for duplicate name', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist({ name: 'Existing' }))

      await expect(service.create({ name: 'Existing' })).rejects.toThrow(BadRequestException)
    })
  })

  describe('findAll', () => {
    it('should return all playlists sorted', async () => {
      prisma.playlist.findMany.mockResolvedValue([
        makePlaylist({ id: 1, isDefault: true, name: 'Watch Later' }),
        makePlaylist({ id: 2, name: 'Favorites' }),
      ])

      const result = await service.findAll()

      expect(result).toHaveLength(2)
      expect(result[0].name).toBe('Watch Later')
    })
  })

  describe('findOne', () => {
    it('should return a playlist by id', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())

      const result = await service.findOne(1)

      expect(result.id).toBe(1)
    })

    it('should throw NotFoundException for unknown id', async () => {
      prisma.playlist.findUnique.mockResolvedValue(null)

      await expect(service.findOne(999)).rejects.toThrow(NotFoundException)
    })
  })

  describe('update', () => {
    it('should rename a playlist', async () => {
      prisma.playlist.findUnique
        .mockResolvedValueOnce(makePlaylist())
        .mockResolvedValueOnce(null)
      prisma.playlist.update.mockResolvedValue(makePlaylist({ name: 'Renamed' }))

      const result = await service.update(1, { name: 'Renamed' })

      expect(result.name).toBe('Renamed')
    })

    it('should throw BadRequestException for duplicate name', async () => {
      prisma.playlist.findUnique
        .mockResolvedValueOnce(makePlaylist())
        .mockResolvedValueOnce(makePlaylist({ id: 2, name: 'Taken' }))

      await expect(service.update(1, { name: 'Taken' })).rejects.toThrow(BadRequestException)
    })

    it('should throw NotFoundException for unknown id', async () => {
      prisma.playlist.findUnique.mockResolvedValue(null)

      await expect(service.update(999, { name: 'X' })).rejects.toThrow(NotFoundException)
    })
  })

  describe('remove', () => {
    it('should delete a non-default playlist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist())

      await service.remove(1)

      expect(prisma.playlist.delete).toHaveBeenCalledWith({ where: { id: 1 } })
    })

    it('should throw BadRequestException for default playlist', async () => {
      prisma.playlist.findUnique.mockResolvedValue(makePlaylist({ isDefault: true }))

      await expect(service.remove(1)).rejects.toThrow(BadRequestException)
    })

    it('should throw NotFoundException for unknown id', async () => {
      prisma.playlist.findUnique.mockResolvedValue(null)

      await expect(service.remove(999)).rejects.toThrow(NotFoundException)
    })
  })
})
