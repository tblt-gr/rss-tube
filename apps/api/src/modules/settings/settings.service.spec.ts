import { describe, it, expect, vi, beforeEach } from 'vitest'
import { SettingsService } from './settings.service.js'
import { FeedService } from '../feed/feed.service.js'

function createMockPrisma() {
  return {
    settings: {
      upsert: vi.fn(),
    },
  }
}

function createMockFeedService() {
  return {
    updateSchedule: vi.fn(),
  }
}

const DEFAULT_ROW = {
  id: 1,
  refreshIntervalMinutes: 15,
  feedPeriodDays: 30,
  hideWatchedGlobal: false,
  videosPerPage: 30,
  defaultPlaybackSpeed: 1.0,
  hideNoDescriptionGlobal: false,
  autoDeleteEnabled: false,
}

describe('SettingsService', () => {
  let service: SettingsService
  let prisma: ReturnType<typeof createMockPrisma>
  let feedService: ReturnType<typeof createMockFeedService>

  beforeEach(() => {
    prisma = createMockPrisma()
    feedService = createMockFeedService()
    service = new SettingsService(prisma as never, feedService as unknown as FeedService)
  })

  describe('findOne', () => {
    it('should upsert with defaults and return settings', async () => {
      prisma.settings.upsert.mockResolvedValue(DEFAULT_ROW)

      const result = await service.findOne()

      expect(prisma.settings.upsert).toHaveBeenCalledWith({
        where: { id: 1 },
        create: expect.objectContaining({ id: 1, refreshIntervalMinutes: 15, videosPerPage: 30 }),
        update: {},
      })
      expect(result).toEqual({
        refreshIntervalMinutes: 15,
        feedPeriodDays: 30,
        hideWatchedGlobal: false,
        videosPerPage: 30,
        defaultPlaybackSpeed: 1.0,
        hideNoDescriptionGlobal: false,
        autoDeleteEnabled: false,
      })
    })
  })

  describe('update', () => {
    it('should update the settings and return updated values', async () => {
      const updatedRow = { ...DEFAULT_ROW, videosPerPage: 50 }
      prisma.settings.upsert.mockResolvedValueOnce(DEFAULT_ROW)
      prisma.settings.upsert.mockResolvedValueOnce(updatedRow)

      const result = await service.update({ videosPerPage: 50 })

      expect(result.videosPerPage).toBe(50)
      expect(feedService.updateSchedule).not.toHaveBeenCalled()
    })

    it('should call feedService.updateSchedule when refreshIntervalMinutes changes', async () => {
      const updatedRow = { ...DEFAULT_ROW, refreshIntervalMinutes: 30 }
      prisma.settings.upsert.mockResolvedValueOnce(DEFAULT_ROW)
      prisma.settings.upsert.mockResolvedValueOnce(updatedRow)

      await service.update({ refreshIntervalMinutes: 30 })

      expect(feedService.updateSchedule).toHaveBeenCalledWith(30)
    })

    it('should not call feedService.updateSchedule when refreshIntervalMinutes is unchanged', async () => {
      const updatedRow = { ...DEFAULT_ROW, feedPeriodDays: 7 }
      prisma.settings.upsert.mockResolvedValueOnce(DEFAULT_ROW)
      prisma.settings.upsert.mockResolvedValueOnce(updatedRow)

      await service.update({ feedPeriodDays: 7, refreshIntervalMinutes: 15 })

      expect(feedService.updateSchedule).not.toHaveBeenCalled()
    })
  })
})
