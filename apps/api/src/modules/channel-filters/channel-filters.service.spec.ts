import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NotFoundException } from '@nestjs/common'
import { ChannelFiltersService } from '@modules/channel-filters/channel-filters.service'

function createMockPrisma() {
  return {
    channel: {
      findUnique: vi.fn(),
    },
    channelFilter: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  }
}

function makeFilter(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 1,
    channelId: 10,
    field: 'TITLE',
    mode: 'BLACKLIST',
    expressions: ['spam'],
    isEnabled: true,
    createdAt: new Date('2024-01-01T00:00:00Z'),
    updatedAt: new Date('2024-01-01T00:00:00Z'),
    ...overrides,
  }
}

describe('ChannelFiltersService', () => {
  let service: ChannelFiltersService
  let prisma: ReturnType<typeof createMockPrisma>

  beforeEach(() => {
    prisma = createMockPrisma()
    service = new ChannelFiltersService(prisma as never)
  })

  describe('findAll', () => {
    it('returns filters ordered by createdAt asc', async () => {
      prisma.channel.findUnique.mockResolvedValue({ id: 10 })
      prisma.channelFilter.findMany.mockResolvedValue([
        makeFilter({ id: 1 }),
        makeFilter({ id: 2 }),
      ])

      const result = await service.findAll(10)

      expect(result).toHaveLength(2)
      expect(prisma.channelFilter.findMany).toHaveBeenCalledWith({
        where: { channelId: 10 },
        orderBy: { createdAt: 'asc' },
      })
    })

    it('throws NotFoundException if channel does not exist', async () => {
      prisma.channel.findUnique.mockResolvedValue(null)

      await expect(service.findAll(999)).rejects.toThrow(NotFoundException)
    })

    it('maps dates to ISO strings', async () => {
      prisma.channel.findUnique.mockResolvedValue({ id: 10 })
      prisma.channelFilter.findMany.mockResolvedValue([makeFilter()])

      const result = await service.findAll(10)

      expect(result[0].createdAt).toBe('2024-01-01T00:00:00.000Z')
      expect(result[0].updatedAt).toBe('2024-01-01T00:00:00.000Z')
    })
  })

  describe('isEnabled', () => {
    it('lists enabled and disabled filters with their state', async () => {
      prisma.channel.findUnique.mockResolvedValue({ id: 10 })
      prisma.channelFilter.findMany.mockResolvedValue([
        makeFilter({ id: 1 }),
        makeFilter({ id: 2, isEnabled: false }),
      ])

      const result = await service.findAll(10)

      expect(result.map((f) => f.isEnabled)).toEqual([true, false])
    })

    it.each([true, false])('persists and returns isEnabled %s', async (isEnabled) => {
      prisma.channelFilter.findFirst.mockResolvedValue(makeFilter({ isEnabled: !isEnabled }))
      prisma.channelFilter.update.mockResolvedValue(makeFilter({ isEnabled }))

      const result = await service.update(10, 1, { isEnabled })

      expect(result.isEnabled).toBe(isEnabled)
      expect(prisma.channelFilter.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { isEnabled },
      })
    })
  })

  describe('create', () => {
    it('creates a filter for the channel', async () => {
      prisma.channel.findUnique.mockResolvedValue({ id: 10 })
      prisma.channelFilter.create.mockResolvedValue(
        makeFilter({ field: 'DESCRIPTION', mode: 'WHITELIST', expressions: ['tutorial'] }),
      )

      const result = await service.create(10, {
        field: 'DESCRIPTION',
        mode: 'WHITELIST',
        expressions: ['tutorial'],
      })

      expect(result.field).toBe('DESCRIPTION')
      expect(result.mode).toBe('WHITELIST')
      expect(prisma.channelFilter.create).toHaveBeenCalledWith({
        data: { channelId: 10, field: 'DESCRIPTION', mode: 'WHITELIST', expressions: ['tutorial'] },
      })
    })

    it('throws NotFoundException if channel does not exist', async () => {
      prisma.channel.findUnique.mockResolvedValue(null)

      await expect(
        service.create(999, { field: 'TITLE', mode: 'BLACKLIST', expressions: ['spam'] }),
      ).rejects.toThrow(NotFoundException)
    })
  })

  describe('update', () => {
    it('updates a filter', async () => {
      prisma.channelFilter.findFirst.mockResolvedValue(makeFilter())
      prisma.channelFilter.update.mockResolvedValue(makeFilter({ expressions: ['ads', 'promo'] }))

      const result = await service.update(10, 1, { expressions: ['ads', 'promo'] })

      expect(result.expressions).toEqual(['ads', 'promo'])
      expect(prisma.channelFilter.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { expressions: ['ads', 'promo'] },
      })
    })

    it('throws NotFoundException if filter does not belong to channel', async () => {
      prisma.channelFilter.findFirst.mockResolvedValue(null)

      await expect(service.update(10, 999, { expressions: ['test'] })).rejects.toThrow(
        NotFoundException,
      )
    })
  })

  describe('remove', () => {
    it('deletes a filter', async () => {
      prisma.channelFilter.findFirst.mockResolvedValue(makeFilter())
      prisma.channelFilter.delete.mockResolvedValue(makeFilter())

      await expect(service.remove(10, 1)).resolves.toBeUndefined()
      expect(prisma.channelFilter.delete).toHaveBeenCalledWith({ where: { id: 1 } })
    })

    it('throws NotFoundException if filter does not belong to channel', async () => {
      prisma.channelFilter.findFirst.mockResolvedValue(null)

      await expect(service.remove(10, 999)).rejects.toThrow(NotFoundException)
    })
  })
})
