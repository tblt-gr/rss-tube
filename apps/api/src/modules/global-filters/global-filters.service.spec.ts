import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GlobalFiltersService } from '@modules/global-filters/global-filters.service'

function createMockPrisma() {
  return {
    globalFilter: {
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  }
}

function makeFilter(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 1,
    field: 'TITLE',
    expressions: ['spam'],
    isEnabled: true,
    createdAt: new Date('2024-01-01T00:00:00Z'),
    updatedAt: new Date('2024-01-01T00:00:00Z'),
    ...overrides,
  }
}

describe('GlobalFiltersService', () => {
  let service: GlobalFiltersService
  let prisma: ReturnType<typeof createMockPrisma>

  beforeEach(() => {
    prisma = createMockPrisma()
    service = new GlobalFiltersService(prisma as never)
  })

  it('lists enabled and disabled filters with their state', async () => {
    prisma.globalFilter.findMany.mockResolvedValue([
      makeFilter({ id: 1 }),
      makeFilter({ id: 2, isEnabled: false }),
    ])

    const result = await service.findAll()

    expect(result.map((f) => f.isEnabled)).toEqual([true, false])
    expect(prisma.globalFilter.findMany).toHaveBeenCalledWith({ orderBy: { createdAt: 'asc' } })
  })

  it('leaves the enabled state to the database default on creation', async () => {
    prisma.globalFilter.create.mockResolvedValue(makeFilter())

    const result = await service.create({ field: 'TITLE', expressions: ['spam'] })

    expect(result.isEnabled).toBe(true)
    expect(prisma.globalFilter.create).toHaveBeenCalledWith({
      data: { field: 'TITLE', expressions: ['spam'] },
    })
  })

  it.each([true, false])('persists and returns isEnabled %s', async (isEnabled) => {
    prisma.globalFilter.update.mockResolvedValue(makeFilter({ isEnabled }))

    const result = await service.update(1, { isEnabled })

    expect(result.isEnabled).toBe(isEnabled)
    expect(prisma.globalFilter.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { isEnabled },
    })
  })
})
