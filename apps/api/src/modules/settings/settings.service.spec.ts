import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { ConfigService } from '@nestjs/config'
import { SettingsService } from '@modules/settings/settings.service'
import { FeedService } from '@modules/feed/feed.service'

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

function createMockConfigService(googleApiKey: string | undefined = undefined) {
  return {
    get: vi.fn(() => googleApiKey),
  }
}

const DEFAULT_ROW = {
  id: 1,
  refreshIntervalMinutes: 15,
  feedPeriodDays: 30,
  hideWatchedGlobal: false,
  feedColumns: 4,
  defaultPlaybackSpeed: 1.0,
  hideNoDescriptionGlobal: false,
  autoDeleteEnabled: false,
}

describe('SettingsService', () => {
  let service: SettingsService
  let prisma: ReturnType<typeof createMockPrisma>
  let feedService: ReturnType<typeof createMockFeedService>
  let configService: ReturnType<typeof createMockConfigService>

  beforeEach(() => {
    prisma = createMockPrisma()
    feedService = createMockFeedService()
    configService = createMockConfigService()
    service = new SettingsService(
      prisma as never,
      feedService as unknown as FeedService,
      configService as unknown as ConfigService,
    )
  })

  describe('findOne', () => {
    it('should upsert with defaults and return settings', async () => {
      prisma.settings.upsert.mockResolvedValue(DEFAULT_ROW)

      const result = await service.findOne()

      expect(prisma.settings.upsert).toHaveBeenCalledWith({
        where: { id: 1 },
        create: expect.objectContaining({ id: 1, refreshIntervalMinutes: 15, feedColumns: 4 }),
        update: {},
      })
      expect(result).toEqual({
        refreshIntervalMinutes: 15,
        feedPeriodDays: 30,
        hideWatchedGlobal: false,
        feedColumns: 4,
        defaultPlaybackSpeed: 1.0,
        hideNoDescriptionGlobal: false,
        autoDeleteEnabled: false,
        googleApiKeyConfigured: false,
      })
    })

    it('should expose googleApiKeyConfigured when GOOGLE_API_KEY is set', async () => {
      configService.get.mockReturnValue('some-key')
      prisma.settings.upsert.mockResolvedValue(DEFAULT_ROW)

      const result = await service.findOne()

      expect(result.googleApiKeyConfigured).toBe(true)
    })

    it('should include skipShortsOnImport in default settings', async () => {
      prisma.settings.upsert.mockResolvedValue({
        id: 1,
        refreshIntervalMinutes: 15,
        feedPeriodDays: 30,
        hideWatchedGlobal: false,
        feedColumns: 4,
        defaultPlaybackSpeed: 1,
        hideNoDescriptionGlobal: false,
        autoDeleteEnabled: false,
        skipShortsOnImport: true,
      })

      const result = await service.findOne()

      expect(result.skipShortsOnImport).toBe(true)
    })
  })

  describe('update', () => {
    it('should update the settings and return updated values', async () => {
      const updatedRow = { ...DEFAULT_ROW, feedColumns: 5 }
      prisma.settings.upsert.mockResolvedValueOnce(DEFAULT_ROW)
      prisma.settings.upsert.mockResolvedValueOnce(updatedRow)

      const result = await service.update({ feedColumns: 5 })

      expect(result.feedColumns).toBe(5)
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
