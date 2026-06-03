import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CleanupService } from './cleanup.service.js'

function createMockPrisma() {
  return {
    settings: {
      findUnique: vi.fn(),
    },
    video: {
      findMany: vi.fn().mockResolvedValue([]),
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
    vi.useFakeTimers()
    prisma = createMockPrisma()
    feedService = createMockFeedService()
    scheduler = createMockScheduler()
    service = new CleanupService(prisma as never, feedService as never, scheduler as never)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('onModuleInit', () => {
    it('registers the cleanup interval', () => {
      prisma.settings.findUnique.mockResolvedValue(null)

      service.onModuleInit()

      expect(scheduler.addInterval).toHaveBeenCalledWith('video-cleanup', expect.any(Object))
    })

    it('deletes existing interval before adding to prevent double-registration', () => {
      scheduler.doesExist.mockReturnValue(true)
      prisma.settings.findUnique.mockResolvedValue(null)

      service.onModuleInit()

      expect(scheduler.deleteInterval).toHaveBeenCalledWith('video-cleanup')
      expect(scheduler.addInterval).toHaveBeenCalledWith('video-cleanup', expect.any(Object))
    })
  })

  describe('onModuleDestroy', () => {
    it('deletes interval when it exists', () => {
      scheduler.doesExist.mockReturnValue(true)

      service.onModuleDestroy()

      expect(scheduler.deleteInterval).toHaveBeenCalledWith('video-cleanup')
    })

    it('does not throw when interval does not exist', () => {
      scheduler.doesExist.mockReturnValue(false)

      expect(() => service.onModuleDestroy()).not.toThrow()
      expect(scheduler.deleteInterval).not.toHaveBeenCalled()
    })
  })

  describe('runCleanup', () => {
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
      prisma.video.findMany.mockResolvedValueOnce([{ id: 1 }, { id: 2 }, { id: 3 }])
      prisma.video.findMany.mockResolvedValueOnce([])
      prisma.video.deleteMany.mockResolvedValue({ count: 3 })

      const before = new Date()
      await service.runCleanup()
      const after = new Date()

      expect(prisma.video.findMany).toHaveBeenCalledTimes(2)
      expect(prisma.video.deleteMany).toHaveBeenCalledOnce()
      const { where } = prisma.video.findMany.mock.calls[0][0]

      expect(where.progress).toEqual({
        some: { userId: 1, isHidden: true, watchedAt: null, position: null },
        none: { userId: { not: 1 } },
      })
      expect(where.playlistItems).toEqual({ none: {} })
      expect(where.markers).toEqual({ none: {} })
      expect(prisma.video.findMany.mock.calls[0][0].select).toEqual({ id: true })
      expect(prisma.video.findMany.mock.calls[0][0].take).toBe(500)
      expect(prisma.video.deleteMany).toHaveBeenCalledWith({
        where: expect.objectContaining({ id: { in: [1, 2, 3] } }),
      })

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
})
