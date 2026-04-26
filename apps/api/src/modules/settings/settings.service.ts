import { Injectable } from '@nestjs/common'
import type { Settings, UpdateSettingsDto } from '@shared/schemas/settings.schema'
import { PrismaService } from '../../database/prisma.service.js'
import { FeedService } from '../feed/feed.service.js'
import {
  DEFAULT_FEED_PERIOD_DAYS,
  DEFAULT_REFRESH_INTERVAL_MINUTES,
} from '../../config/defaults.js'

const SETTINGS_ID = 1

const DEFAULT_SETTINGS = {
  refreshIntervalMinutes: DEFAULT_REFRESH_INTERVAL_MINUTES,
  feedPeriodDays: DEFAULT_FEED_PERIOD_DAYS,
  hideWatchedGlobal: false,
  hideShortsGlobal: false,
  hideLiveGlobal: false,
  videosPerPage: 30,
  defaultPlaybackSpeed: 1.0,
  hideNoDescriptionGlobal: false,
  autoDeleteEnabled: false,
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
    hideNoDescriptionGlobal: boolean
    autoDeleteEnabled: boolean
  }): Settings {
    return {
      refreshIntervalMinutes: settings.refreshIntervalMinutes,
      feedPeriodDays: settings.feedPeriodDays,
      hideWatchedGlobal: settings.hideWatchedGlobal,
      hideShortsGlobal: settings.hideShortsGlobal,
      hideLiveGlobal: settings.hideLiveGlobal,
      videosPerPage: settings.videosPerPage,
      defaultPlaybackSpeed: settings.defaultPlaybackSpeed,
      hideNoDescriptionGlobal: settings.hideNoDescriptionGlobal,
      autoDeleteEnabled: settings.autoDeleteEnabled,
    }
  }
}
