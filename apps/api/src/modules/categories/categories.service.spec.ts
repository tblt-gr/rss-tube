import { describe, it, expect, vi, beforeEach } from 'vitest'
import { BadRequestException, NotFoundException } from '@nestjs/common'
import { CategoriesService } from '@modules/categories/categories.service'

function createMockPrisma() {
  return {
    category: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
      aggregate: vi.fn(),
    },
    channel: {
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
    channelCategory: {
      deleteMany: vi.fn(),
      createMany: vi.fn(),
    },
    $transaction: vi.fn(),
  }
}

function makeCategory(overrides: Partial<{
  id: number
  name: string
  position: number
  muted: boolean
  createdAt: Date
  _count: { channelCategories: number }
  channelCategories: Array<{ channel: { _count: { videos: number } } }>
}> = {}) {
  return {
    id: 1,
    name: 'Tech',
    position: 0,
    muted: false,
    createdAt: new Date('2024-01-01'),
    _count: { channelCategories: 2 },
    channelCategories: [] as Array<{ channel: { _count: { videos: number } } }>,
    ...overrides,
  }
}

describe('CategoriesService', () => {
  let service: CategoriesService
  let prisma: ReturnType<typeof createMockPrisma>

  beforeEach(() => {
    prisma = createMockPrisma()
    service = new CategoriesService(prisma as never)
  })

  describe('findAll', () => {
    it('should return categories ordered by position with channelCount and videoCount', async () => {
      const categories = [
        makeCategory({
          id: 1, name: 'Alpha', position: 0, _count: { channelCategories: 3 },
          channelCategories: [
            { channel: { _count: { videos: 5 } } },
            { channel: { _count: { videos: 2 } } },
          ],
        }),
        makeCategory({
          id: 2, name: 'Beta', position: 1, _count: { channelCategories: 1 },
          channelCategories: [{ channel: { _count: { videos: 10 } } }],
        }),
      ]
      prisma.category.findMany.mockResolvedValue(categories)

      const result = await service.findAll()

      expect(prisma.category.findMany).toHaveBeenCalledWith({
        orderBy: { position: 'asc' },
        include: {
          _count: { select: { channelCategories: true } },
          channelCategories: {
            where: { channel: { muted: false } },
            select: {
              channel: {
                select: {
                  _count: { select: { videos: { where: { isHidden: false } } } },
                },
              },
            },
          },
        },
      })
      expect(result).toHaveLength(2)
      expect(result[0].channelCount).toBe(3)
      expect(result[0].videoCount).toBe(7)
      expect(result[1].channelCount).toBe(1)
      expect(result[1].videoCount).toBe(10)
    })

    it('should return empty array when no categories exist', async () => {
      prisma.category.findMany.mockResolvedValue([])

      const result = await service.findAll()

      expect(result).toEqual([])
    })
  })

  describe('create', () => {
    it('should create category with position = max + 1', async () => {
      prisma.category.aggregate.mockResolvedValue({ _max: { position: 2 } })
      prisma.category.create.mockResolvedValue(makeCategory({ position: 3 }))

      const result = await service.create({ name: 'New Category' })

      expect(prisma.category.create).toHaveBeenCalledWith({
        data: { name: 'New Category', position: 3 },
        include: { _count: { select: { channelCategories: true } } },
      })
      expect(result.position).toBe(3)
    })

    it('should assign position 0 when no categories exist yet', async () => {
      prisma.category.aggregate.mockResolvedValue({ _max: { position: null } })
      prisma.category.create.mockResolvedValue(makeCategory({ position: 0 }))

      await service.create({ name: 'First' })

      expect(prisma.category.create).toHaveBeenCalledWith({
        data: { name: 'First', position: 0 },
        include: { _count: { select: { channelCategories: true } } },
      })
    })

    it('should map _count.channelCategories to channelCount in DTO', async () => {
      prisma.category.aggregate.mockResolvedValue({ _max: { position: null } })
      prisma.category.create.mockResolvedValue(makeCategory({ _count: { channelCategories: 0 } }))

      const result = await service.create({ name: 'Empty' })

      expect(result.channelCount).toBe(0)
    })
  })

  describe('update', () => {
    it('should rename the category', async () => {
      prisma.category.findUnique.mockResolvedValue(makeCategory())
      prisma.category.update.mockResolvedValue(makeCategory({ name: 'Renamed' }))

      const result = await service.update(1, { name: 'Renamed' })

      expect(prisma.category.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { name: 'Renamed' },
        include: { _count: { select: { channelCategories: true } } },
      })
      expect(result.name).toBe('Renamed')
    })

    it('should throw NotFoundException when category does not exist', async () => {
      prisma.category.findUnique.mockResolvedValue(null)

      await expect(service.update(999, { name: 'X' })).rejects.toThrow(NotFoundException)
      expect(prisma.category.update).not.toHaveBeenCalled()
    })
  })

  describe('remove', () => {
    it('should delete the category', async () => {
      prisma.category.findUnique.mockResolvedValue(makeCategory())
      prisma.category.delete.mockResolvedValue(makeCategory())

      await expect(service.remove(1)).resolves.toBeUndefined()

      expect(prisma.category.delete).toHaveBeenCalledWith({ where: { id: 1 } })
    })

    it('should throw NotFoundException when category does not exist', async () => {
      prisma.category.findUnique.mockResolvedValue(null)

      await expect(service.remove(999)).rejects.toThrow(NotFoundException)
      expect(prisma.category.delete).not.toHaveBeenCalled()
    })
  })

  describe('setMuted', () => {
    it('should mute category and update all its channels', async () => {
      const updated = makeCategory({ muted: true })
      prisma.category.findUnique.mockResolvedValue(makeCategory())
      prisma.category.update.mockReturnValue(updated)
      prisma.channel.updateMany.mockReturnValue({ count: 2 })
      prisma.$transaction.mockResolvedValue([updated, { count: 2 }])

      const result = await service.setMuted(1, { muted: true })

      expect(prisma.$transaction).toHaveBeenCalledTimes(1)
      const ops = prisma.$transaction.mock.calls[0][0] as unknown[]
      expect(ops).toHaveLength(2)
      expect(prisma.category.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { muted: true },
        include: { _count: { select: { channelCategories: true } } },
      })
      expect(prisma.channel.updateMany).toHaveBeenCalledWith({
        where: { categories: { some: { categoryId: 1 } } },
        data: { muted: true },
      })
      expect(result.muted).toBe(true)
    })

    it('should unmute category and all its channels', async () => {
      const updated = makeCategory({ muted: false })
      prisma.category.findUnique.mockResolvedValue(makeCategory({ muted: true }))
      prisma.category.update.mockReturnValue(updated)
      prisma.channel.updateMany.mockReturnValue({ count: 2 })
      prisma.$transaction.mockResolvedValue([updated, { count: 2 }])

      const result = await service.setMuted(1, { muted: false })

      expect(prisma.channel.updateMany).toHaveBeenCalledWith({
        where: { categories: { some: { categoryId: 1 } } },
        data: { muted: false },
      })
      expect(result.muted).toBe(false)
    })

    it('should throw NotFoundException when category does not exist', async () => {
      prisma.category.findUnique.mockResolvedValue(null)

      await expect(service.setMuted(999, { muted: true })).rejects.toThrow(NotFoundException)
      expect(prisma.$transaction).not.toHaveBeenCalled()
    })
  })

  describe('reorder', () => {
    it('should update positions for each category in order', async () => {
      prisma.category.findMany.mockResolvedValue([{ id: 3 }, { id: 1 }, { id: 2 }])
      prisma.category.update.mockReturnValue({})
      prisma.$transaction.mockResolvedValue([{}, {}, {}])

      await expect(service.reorder({ orderedIds: [3, 1, 2] })).resolves.toBeUndefined()

      expect(prisma.category.findMany).toHaveBeenCalled()
      expect(prisma.$transaction).toHaveBeenCalledTimes(1)
      expect(prisma.category.update).toHaveBeenCalledWith({
        where: { id: 3 },
        data: { position: 0 },
      })
      expect(prisma.category.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { position: 1 },
      })
      expect(prisma.category.update).toHaveBeenCalledWith({
        where: { id: 2 },
        data: { position: 2 },
      })
    })

    it('should throw BadRequestException when orderedIds count mismatches total', async () => {
      prisma.category.findMany.mockResolvedValue([{ id: 1 }, { id: 2 }, { id: 3 }])

      await expect(service.reorder({ orderedIds: [1, 2] })).rejects.toThrow(BadRequestException)
      expect(prisma.$transaction).not.toHaveBeenCalled()
    })

    it('should throw BadRequestException when orderedIds contain unknown IDs', async () => {
      prisma.category.findMany.mockResolvedValue([{ id: 1 }, { id: 2 }, { id: 3 }])

      await expect(service.reorder({ orderedIds: [1, 2, 999] })).rejects.toThrow(BadRequestException)
      expect(prisma.$transaction).not.toHaveBeenCalled()
    })
  })

  describe('setChannels', () => {
    it('should reassign channels to the category using channelCategory junction', async () => {
      prisma.category.findUnique.mockResolvedValue(makeCategory())
      prisma.channel.findMany.mockResolvedValue([{ id: 5 }, { id: 6 }])
      prisma.channelCategory.deleteMany.mockReturnValue({ count: 2 })
      prisma.channelCategory.createMany.mockReturnValue({ count: 2 })
      prisma.$transaction.mockResolvedValue([{ count: 2 }, { count: 2 }])

      await expect(service.setChannels(1, { channelIds: [5, 6] })).resolves.toBeUndefined()

      expect(prisma.$transaction).toHaveBeenCalledTimes(1)
      const ops = prisma.$transaction.mock.calls[0][0] as unknown[]
      expect(ops).toHaveLength(2)
      expect(prisma.channelCategory.deleteMany).toHaveBeenCalledWith({
        where: { categoryId: 1 },
      })
      expect(prisma.channelCategory.createMany).toHaveBeenCalledWith({
        data: [
          { channelId: 5, categoryId: 1 },
          { channelId: 6, categoryId: 1 },
        ],
        skipDuplicates: true,
      })
    })

    it('should work with empty channelIds (clear all channels from category)', async () => {
      prisma.category.findUnique.mockResolvedValue(makeCategory())
      prisma.channelCategory.deleteMany.mockReturnValue({ count: 3 })
      prisma.channelCategory.createMany.mockReturnValue({ count: 0 })
      prisma.$transaction.mockResolvedValue([{ count: 3 }, { count: 0 }])

      await expect(service.setChannels(1, { channelIds: [] })).resolves.toBeUndefined()

      expect(prisma.channelCategory.createMany).toHaveBeenCalledWith({
        data: [],
        skipDuplicates: true,
      })
    })

    it('should throw NotFoundException when category does not exist', async () => {
      prisma.category.findUnique.mockResolvedValue(null)

      await expect(service.setChannels(999, { channelIds: [1] })).rejects.toThrow(NotFoundException)
      expect(prisma.$transaction).not.toHaveBeenCalled()
    })
  })
})
