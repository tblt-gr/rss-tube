import { Injectable, Logger, type OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { SchedulerRegistry } from '@nestjs/schedule'
import pLimit from 'p-limit'
import { PrismaService } from '@database/prisma.service'
import { RssService, type RssVideoEntry } from '@modules/feed/rss.service'
import { EventsGateway } from '@websocket/events.gateway'
import { DEFAULT_FEED_PERIOD_DAYS, DEFAULT_REFRESH_INTERVAL_MINUTES } from '@config/defaults'
import { applyChannelFilters, applyGlobalFilters } from '@modules/feed/filter-entries'
import { YOUTUBE_CHANNEL_FEED_URL } from '@lib/youtube-utils'
const RSS_MIN_FETCH_INTERVAL_MS = 30 * 60 * 1000 // 30 minutes

type UpsertChannel = {
  id: number
  name: string
  youtubeId: string | null
  avatarUrl?: string | null
}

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
    const settings = await this.prisma.settings.findUnique({ where: { id: 1 } })
    const intervalMinutes = settings?.refreshIntervalMinutes ?? DEFAULT_REFRESH_INTERVAL_MINUTES
    this.logger.log(`Scheduling RSS refresh every ${intervalMinutes} minutes`)

    this.scheduleRefresh(intervalMinutes)

    void this.refreshAll()
  }

  private scheduleRefresh(intervalMinutes: number): void {
    if (this.scheduler.doesExist('interval', 'rss-refresh')) {
      this.scheduler.deleteInterval('rss-refresh')
    }
    const interval = setInterval(() => void this.refreshAll(), intervalMinutes * 60 * 1000)
    interval.unref()
    this.scheduler.addInterval('rss-refresh', interval)
  }

  async refreshAll(
    force = false,
    options: { youtubeChannelId?: string; categoryId?: number } = {},
  ): Promise<{ newVideos: number }> {
    if (this.refreshInProgress) {
      this.logger.warn('Refresh already in progress, skipping')
      return { newVideos: 0 }
    }

    this.refreshInProgress = true
    let newVideoCount = 0

    try {
      const channels = await this.prisma.channel.findMany({
        where: {
          muted: false,
          ...(options.youtubeChannelId ? { youtubeId: options.youtubeChannelId } : {}),
          ...(options.categoryId
            ? { categories: { some: { categoryId: options.categoryId } } }
            : {}),
        },
        orderBy: { name: 'asc' },
        include: { filters: { where: { isEnabled: true } } },
      })

      const totalChannels = channels.length
      this.logger.log(`Starting RSS refresh for ${totalChannels} channels`)

      const settings = await this.prisma.settings.findUnique({ where: { id: 1 } })
      const periodDays = settings?.feedPeriodDays ?? DEFAULT_FEED_PERIOD_DAYS
      const periodDate = new Date()
      periodDate.setDate(periodDate.getDate() - periodDays)

      const globalFilters = await this.prisma.globalFilter.findMany({ where: { isEnabled: true } })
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

  async refreshSingleChannel(
    youtubeChannelId: string,
    force = false,
  ): Promise<{ newVideos: number }> {
    return this.refreshAll(force, { youtubeChannelId })
  }

  async refreshCategory(categoryId: number, force = false): Promise<{ newVideos: number }> {
    return this.refreshAll(force, { categoryId })
  }

  isRefreshInProgress(): boolean {
    return this.refreshInProgress
  }

  updateSchedule(intervalMinutes: number): void {
    this.scheduleRefresh(intervalMinutes)
    this.logger.log(`RSS refresh interval updated to ${intervalMinutes} minutes`)
  }

  async onModuleDestroy() {
    if (this.scheduler.doesExist('interval', 'rss-refresh')) {
      this.scheduler.deleteInterval('rss-refresh')
    }
  }

  async upsertChannelVideos(
    channel: UpsertChannel,
    entries: RssVideoEntry[],
    options: { skipShortsOnImport: boolean },
  ): Promise<number> {
    if (entries.length === 0) return 0

    const youtubeIds = entries.map((e) => e.youtubeId)

    const existing = await this.prisma.video.findMany({
      where: { youtubeId: { in: youtubeIds } },
      select: {
        youtubeId: true,
        channelId: true,
        channelName: true,
        channelYoutubeId: true,
        channelAvatarUrl: true,
        title: true,
        description: true,
        publishedAt: true,
        viewCount: true,
        isShort: true,
      },
    })
    const existingById = new Map(existing.map((v) => [v.youtubeId, v]))

    const newEntries = entries.filter(
      (e) => !existingById.has(e.youtubeId) && (!options.skipShortsOnImport || !e.isShort),
    )
    const avatarUrl = channel.avatarUrl ?? null
    const changedEntries = entries.filter((e) => {
      const current = existingById.get(e.youtubeId)
      if (!current) return false
      return (
        current.channelId !== channel.id ||
        current.channelName !== channel.name ||
        current.channelYoutubeId !== channel.youtubeId ||
        current.channelAvatarUrl !== avatarUrl ||
        current.title !== e.title ||
        current.description !== e.description ||
        current.publishedAt.getTime() !== e.publishedAt.getTime() ||
        current.viewCount !== e.viewCount ||
        current.isShort !== e.isShort
      )
    })

    if (newEntries.length > 0) {
      await this.prisma.video.createMany({
        data: newEntries.map((e) => ({
          youtubeId: e.youtubeId,
          channelId: channel.id,
          channelName: channel.name,
          channelYoutubeId: channel.youtubeId,
          channelAvatarUrl: avatarUrl,
          title: e.title,
          description: e.description,
          publishedAt: e.publishedAt,
          viewCount: e.viewCount,
          isShort: e.isShort,
        })),
        skipDuplicates: true,
      })
    }

    if (changedEntries.length > 0) {
      await this.prisma.$transaction(
        changedEntries.map((e) =>
          this.prisma.video.update({
            where: { youtubeId: e.youtubeId },
            data: {
              channelId: channel.id,
              channelName: channel.name,
              channelYoutubeId: channel.youtubeId,
              channelAvatarUrl: avatarUrl,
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

    return this.upsertChannelVideos(channel, afterGlobalFilters, { skipShortsOnImport })
  }
}
