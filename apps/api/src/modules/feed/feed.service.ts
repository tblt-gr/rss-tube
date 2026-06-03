import { Injectable, Logger, type OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { SchedulerRegistry } from '@nestjs/schedule'
import pLimit from 'p-limit'
import { PrismaService } from '../../database/prisma.service.js'
import { RssService } from './rss.service.js'
import { EventsGateway } from '../../websocket/events.gateway.js'
import {
  DEFAULT_FEED_PERIOD_DAYS,
  DEFAULT_REFRESH_INTERVAL_MINUTES,
} from '../../config/defaults.js'
import { applyChannelFilters, applyGlobalFilters } from './filter-entries.js'
import { YOUTUBE_CHANNEL_FEED_URL } from '../../lib/youtube-utils.js'
import { DEFAULT_USER_ID } from '../../common/default-user.js'
const RSS_MIN_FETCH_INTERVAL_MS = 30 * 60 * 1000 // 30 minutes

@Injectable()
export class FeedService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FeedService.name)
  private refreshInProgress = false

  constructor(
    private readonly prisma: PrismaService,
    private readonly rss: RssService,
    private readonly scheduler: SchedulerRegistry,
    private readonly events: EventsGateway,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit() {
    const settings = await this.prisma.settings.findUnique({ where: { userId: DEFAULT_USER_ID } })
    const intervalMinutes = settings?.refreshIntervalMinutes ?? DEFAULT_REFRESH_INTERVAL_MINUTES
    this.logger.log(`Scheduling RSS refresh every ${intervalMinutes} minutes`)

    if (this.scheduler.doesExist('interval', 'rss-refresh')) {
      this.scheduler.deleteInterval('rss-refresh')
    }
    const interval = setInterval(() => void this.refreshAll(), intervalMinutes * 60 * 1000)
    interval.unref()
    this.scheduler.addInterval('rss-refresh', interval)

    void this.refreshAll()
  }

  async refreshAll(force = false): Promise<{ newVideos: number }> {
    if (this.refreshInProgress) {
      this.logger.warn('Refresh already in progress, skipping')
      return { newVideos: 0 }
    }

    this.refreshInProgress = true
    let newVideoCount = 0

    try {
      const channels = await this.prisma.channel.findMany({
        where: { userId: DEFAULT_USER_ID, muted: false },
        orderBy: { name: 'asc' },
        include: { filters: true },
      })

      const totalChannels = channels.length
      this.logger.log(`Starting RSS refresh for ${totalChannels} channels`)

      const settings = await this.prisma.settings.findUnique({
        where: { userId: DEFAULT_USER_ID },
      })
      const periodDays = settings?.feedPeriodDays ?? DEFAULT_FEED_PERIOD_DAYS
      const periodDate = new Date()
      periodDate.setDate(periodDate.getDate() - periodDays)

      const globalFilters = await this.prisma.globalFilter.findMany({
        where: { userId: DEFAULT_USER_ID },
      })
      const hideNoDescription = settings?.hideNoDescriptionGlobal ?? false
      const skipShortsOnImport = settings?.skipShortsOnImport ?? true

      const now = new Date()
      const limit = pLimit(this.configService.get<number>('RSS_CONCURRENCY') ?? 1)

      let processedCount = 0

      const results = await Promise.allSettled(
        channels.map((channel) =>
          limit(async () => {
            if (!force && this.isRecentlyFetched(channel.lastFetchedAt, now)) {
              this.logger.debug(`Skipping "${channel.name}": fetched less than 30 min ago`)
              return 0
            }

            const count = await this.refreshChannel(
              channel,
              periodDate,
              globalFilters,
              hideNoDescription,
              skipShortsOnImport,
            )

            await this.prisma.channel.update({
              where: { id: channel.id },
              data: { lastFetchedAt: now },
            })

            return count
          }).finally(() => {
            processedCount++
            this.events.emitRefreshProgress(processedCount, totalChannels)
          }),
        ),
      )

      for (const result of results) {
        if (result.status === 'fulfilled') {
          newVideoCount += result.value
        } else {
          this.logger.warn(`Channel fetch failed: ${result.reason}`)
        }
      }

      this.logger.log(
        `RSS refresh complete: ${newVideoCount} new video(s) found across ${channels.length} channels`,
      )

      this.events.emitRefreshComplete(newVideoCount)

      return { newVideos: newVideoCount }
    } finally {
      this.refreshInProgress = false
    }
  }

  isRefreshInProgress(): boolean {
    return this.refreshInProgress
  }

  updateSchedule(intervalMinutes: number): void {
    if (this.scheduler.doesExist('interval', 'rss-refresh')) {
      this.scheduler.deleteInterval('rss-refresh')
    }
    const interval = setInterval(() => void this.refreshAll(), intervalMinutes * 60 * 1000)
    interval.unref()
    this.scheduler.addInterval('rss-refresh', interval)
    this.logger.log(`RSS refresh interval updated to ${intervalMinutes} minutes`)
  }

  async onModuleDestroy() {
    if (this.scheduler.doesExist('interval', 'rss-refresh')) {
      this.scheduler.deleteInterval('rss-refresh')
    }
  }

  private isRecentlyFetched(lastFetchedAt: Date | null, now: Date): boolean {
    if (!lastFetchedAt) return false
    return now.getTime() - lastFetchedAt.getTime() < RSS_MIN_FETCH_INTERVAL_MS
  }

  private async refreshChannel(
    channel: {
      id: number
      name: string
      youtubeId: string | null
      avatarUrl?: string | null
      filters: { field: string; mode: string; expressions: string[] }[]
    },
    periodDate: Date,
    globalFilters: { field: string; expressions: string[] }[],
    hideNoDescription: boolean,
    skipShortsOnImport: boolean,
  ): Promise<number> {
    if (!channel.youtubeId) return 0

    const entries = await this.rss.fetchChannelVideos(
      `${YOUTUBE_CHANNEL_FEED_URL}${channel.youtubeId}`,
    )

    const periodFiltered = entries.filter((e) => e.publishedAt >= periodDate)
    if (periodFiltered.length === 0) return 0

    const afterChannelFilters = applyChannelFilters(
      periodFiltered,
      channel.filters as {
        field: 'TITLE' | 'DESCRIPTION'
        mode: 'WHITELIST' | 'BLACKLIST'
        expressions: string[]
      }[],
    )

    if (afterChannelFilters.length === 0) return 0

    const afterGlobalFilters = applyGlobalFilters(
      afterChannelFilters,
      globalFilters as { field: 'TITLE' | 'DESCRIPTION'; expressions: string[] }[],
      hideNoDescription,
    )

    if (afterGlobalFilters.length === 0) return 0

    const youtubeIds = afterGlobalFilters.map((e) => e.youtubeId)

    const existing = await this.prisma.video.findMany({
      where: { youtubeId: { in: youtubeIds } },
      select: { youtubeId: true },
    })
    const existingIds = new Set(existing.map((v) => v.youtubeId))

    const newEntries = afterGlobalFilters.filter(
      (e) => !existingIds.has(e.youtubeId) && (!skipShortsOnImport || !e.isShort),
    )
    const existingEntries = afterGlobalFilters.filter((e) => existingIds.has(e.youtubeId))

    if (newEntries.length > 0) {
      await this.prisma.video.createMany({
        data: newEntries.map((e) => ({
          youtubeId: e.youtubeId,
          channelId: channel.id,
          channelName: channel.name,
          channelYoutubeId: channel.youtubeId,
          channelAvatarUrl: channel.avatarUrl ?? null,
          title: e.title,
          description: e.description,
          publishedAt: e.publishedAt,
          viewCount: e.viewCount,
          isShort: e.isShort,
        })),
        skipDuplicates: true,
      })
    }

    if (existingEntries.length > 0) {
      await this.prisma.$transaction(
        existingEntries.map((e) =>
          this.prisma.video.update({
            where: { youtubeId: e.youtubeId },
            data: {
              channelId: channel.id,
              channelName: channel.name,
              channelYoutubeId: channel.youtubeId,
              channelAvatarUrl: channel.avatarUrl ?? null,
              title: e.title,
              description: e.description,
              publishedAt: e.publishedAt,
              viewCount: e.viewCount,
              isShort: e.isShort,
            },
          }),
        ),
      )
    }

    return newEntries.length
  }
}
