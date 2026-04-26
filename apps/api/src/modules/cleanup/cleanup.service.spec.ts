import { describe, it, expect, vi, beforeEach } from 'vitest'
import { CleanupService } from './cleanup.service.js'

function createMockPrisma() {
  return {
    settings: {
      findUnique: vi.fn(),
    },
    video: {
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
  }
}

function createMockFeedService() {
  return {
    isRefreshInProgress: vi.fn().mockReturnValue(false),
  }
}

function createMockScheduler() {
  return {
    addInterval: vi.fn(),
    doesExist: vi.fn().mockReturnValue(false),
    deleteInterval: vi.fn(),
  }
}

describe('CleanupService', () => {
  let prisma: ReturnType<typeof createMockPrisma>
  let feedService: ReturnType<typeof createMockFeedService>
  let scheduler: ReturnType<typeof createMockScheduler>
  let service: CleanupService

  beforeEach(() => {
    prisma = createMockPrisma()
    feedService = createMockFeedService()
    scheduler = createMockScheduler()
    service = new CleanupService(prisma as never, feedService as never, scheduler as never)
  })

  it('skips cleanup when autoDeleteEnabled is false', async () => {
    prisma.settings.findUnique.mockResolvedValue({
      autoDeleteEnabled: false,
      feedPeriodDays: 7,
    })

    await service.runCleanup()

    expect(prisma.video.deleteMany).not.toHaveBeenCalled()
  })

  it('skips cleanup when settings not found', async () => {
    prisma.settings.findUnique.mockResolvedValue(null)

    await service.runCleanup()

    expect(prisma.video.deleteMany).not.toHaveBeenCalled()
  })

  it('skips cleanup when RSS refresh is in progress', async () => {
    prisma.settings.findUnique.mockResolvedValue({
      autoDeleteEnabled: true,
      feedPeriodDays: 7,
    })
    feedService.isRefreshInProgress.mockReturnValue(true)

    await service.runCleanup()

    expect(prisma.video.deleteMany).not.toHaveBeenCalled()
  })

  it('deletes eligible videos with correct WHERE clause', async () => {
    const feedPeriodDays = 7
    prisma.settings.findUnique.mockResolvedValue({
      autoDeleteEnabled: true,
      feedPeriodDays,
    })
    prisma.video.deleteMany.mockResolvedValue({ count: 3 })

    const before = new Date()
    await service.runCleanup()
    const after = new Date()

    expect(prisma.video.deleteMany).toHaveBeenCalledOnce()
    const { where } = prisma.video.deleteMany.mock.calls[0][0]

    expect(where.isHidden).toBe(true)
    expect(where.savedPosition).toBeNull()
    expect(where.playlistItems).toEqual({ none: {} })
    expect(where.markers).toEqual({ none: {} })

    const cutoff: Date = where.publishedAt.lt
    const expectedMin = new Date(before)
    expectedMin.setDate(expectedMin.getDate() - feedPeriodDays)
    const expectedMax = new Date(after)
    expectedMax.setDate(expectedMax.getDate() - feedPeriodDays)
    expect(cutoff.getTime()).toBeGreaterThanOrEqual(expectedMin.getTime() - 1000)
    expect(cutoff.getTime()).toBeLessThanOrEqual(expectedMax.getTime() + 1000)
  })

  it('does not throw when no videos are deleted', async () => {
    prisma.settings.findUnique.mockResolvedValue({
      autoDeleteEnabled: true,
      feedPeriodDays: 30,
    })
    prisma.video.deleteMany.mockResolvedValue({ count: 0 })

    await expect(service.runCleanup()).resolves.toBeUndefined()
  })
})
