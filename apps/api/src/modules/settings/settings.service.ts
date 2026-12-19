import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import {
  DEFAULT_THEME_PALETTE,
  isThemePalette,
  type Settings,
  type UpdateSettingsDto,
} from '@shared/schemas/settings.schema'
import { PrismaService } from '@database/prisma.service'
import { FeedService } from '@modules/feed/feed.service'
import { DEFAULT_FEED_PERIOD_DAYS, DEFAULT_REFRESH_INTERVAL_MINUTES } from '@config/defaults'
import { DEFAULT_FEED_COLUMNS } from '@shared/constants'

const SETTINGS_ID = 1

const DEFAULT_SETTINGS = {
  refreshIntervalMinutes: DEFAULT_REFRESH_INTERVAL_MINUTES,
  feedPeriodDays: DEFAULT_FEED_PERIOD_DAYS,
  hideWatchedGlobal: false,
  feedColumns: DEFAULT_FEED_COLUMNS,
  defaultPlaybackSpeed: 1.0,
  hideNoDescriptionGlobal: false,
  autoDeleteEnabled: false,
  skipShortsOnImport: true,
  themePalette: DEFAULT_THEME_PALETTE,
  accentColor: null,
}

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly feedService: FeedService,
    private readonly configService: ConfigService,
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
    feedColumns: number
    defaultPlaybackSpeed: number
    hideNoDescriptionGlobal: boolean
    autoDeleteEnabled: boolean
    skipShortsOnImport: boolean
    themePalette: string
    accentColor: string | null
  }): Settings {
    return {
      refreshIntervalMinutes: settings.refreshIntervalMinutes,
      feedPeriodDays: settings.feedPeriodDays,
      hideWatchedGlobal: settings.hideWatchedGlobal,
      feedColumns: settings.feedColumns,
      defaultPlaybackSpeed: settings.defaultPlaybackSpeed,
      hideNoDescriptionGlobal: settings.hideNoDescriptionGlobal,
      autoDeleteEnabled: settings.autoDeleteEnabled,
      skipShortsOnImport: settings.skipShortsOnImport,
      themePalette: isThemePalette(settings.themePalette)
        ? settings.themePalette
        : DEFAULT_THEME_PALETTE,
      accentColor: settings.accentColor,
      googleApiKeyConfigured: Boolean(this.configService.get('GOOGLE_API_KEY')),
    }
  }
}
