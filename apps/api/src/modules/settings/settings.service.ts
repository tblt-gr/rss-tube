import { Injectable } from '@nestjs/common'
import type { Settings, UpdateSettingsDto } from '@shared/schemas/settings.schema.js'
import { PrismaService } from '../../database/prisma.service.js'
import { FeedService } from '../feed/feed.service.js'

const SETTINGS_ID = 1

// These defaults must stay in sync with the Prisma schema defaults and the
// initial useState values in ConfigTab.tsx
const DEFAULT_SETTINGS = {
  refreshIntervalMinutes: 15,
  feedPeriodDays: 30,
  hideWatchedGlobal: false,
  hideShortsGlobal: false,
  hideLiveGlobal: false,
  videosPerPage: 30,
  defaultPlaybackSpeed: 1.0,
}

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly feedService: FeedService,
  ) {}

  async findOne(): Promise<Settings> {
    const settings = await this.prisma.settings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, ...DEFAULT_SETTINGS },
      update: {},
    })
    return this.toDto(settings)
  }

  async update(dto: UpdateSettingsDto): Promise<Settings> {
    const current = await this.findOne()

    const updated = await this.prisma.settings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, ...DEFAULT_SETTINGS, ...dto },
      update: dto,
    })

    if (
      dto.refreshIntervalMinutes !== undefined &&
      dto.refreshIntervalMinutes !== current.refreshIntervalMinutes
    ) {
      this.feedService.updateSchedule(dto.refreshIntervalMinutes)
    }

    return this.toDto(updated)
  }

  private toDto(settings: {
    id: number
    refreshIntervalMinutes: number
    feedPeriodDays: number
    hideWatchedGlobal: boolean
    hideShortsGlobal: boolean
    hideLiveGlobal: boolean
    videosPerPage: number
    defaultPlaybackSpeed: number
  }): Settings {
    return {
      refreshIntervalMinutes: settings.refreshIntervalMinutes,
      feedPeriodDays: settings.feedPeriodDays,
      hideWatchedGlobal: settings.hideWatchedGlobal,
      hideShortsGlobal: settings.hideShortsGlobal,
      hideLiveGlobal: settings.hideLiveGlobal,
      videosPerPage: settings.videosPerPage,
      defaultPlaybackSpeed: settings.defaultPlaybackSpeed,
    }
  }
}
