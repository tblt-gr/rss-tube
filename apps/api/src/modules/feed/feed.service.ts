import { Injectable, Logger, OnModuleInit } from '@nestjs/common'
import { SchedulerRegistry } from '@nestjs/schedule'
import pLimit from 'p-limit'
import { PrismaService } from '../../database/prisma.service.js'
import { RssService } from './rss.service.js'
import { EventsGateway } from '../../websocket/events.gateway.js'
import { DEFAULT_FEED_PERIOD_DAYS, DEFAULT_REFRESH_INTERVAL_MINUTES } from '../../config/defaults.js'

const RSS_CONCURRENCY = 1
const RSS_MIN_FETCH_INTERVAL_MS = 30 * 60 * 1000 // 30 minutes

@Injectable()
export class FeedService implements OnModuleInit {
  private readonly logger = new Logger(FeedService.name)
  private refreshInProgress = false

  constructor(
    private readonly prisma: PrismaService,
    private readonly rss: RssService,
    private readonly scheduler: SchedulerRegistry,
    private readonly events: EventsGateway,
  ) {}

  async onModuleInit() {
    const settings = await this.prisma.settings.findUnique({ where: { id: 1 } })
    const intervalMinutes =
      settings?.refreshIntervalMinutes ?? DEFAULT_REFRESH_INTERVAL_MINUTES
    this.logger.log(`Scheduling RSS refresh every ${intervalMinutes} minutes`)

    const interval = setInterval(
      () => void this.refreshAll(),
      intervalMinutes * 60 * 1000,
    )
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
        where: { muted: false },
        orderBy: { name: 'asc' },
      })

      const totalChannels = channels.length
      this.logger.log(`Starting RSS refresh for ${totalChannels} channels`)

      const settings = await this.prisma.settings.findUnique({ where: { id: 1 } })
      const periodDays = settings?.feedPeriodDays ?? DEFAULT_FEED_PERIOD_DAYS
      const periodDate = new Date()
      periodDate.setDate(periodDate.getDate() - periodDays)

      const now = new Date()
      const limit = pLimit(RSS_CONCURRENCY)

      let processedCount = 0

      const results = await Promise.allSettled(
        channels.map((channel) =>
          limit(async () => {
            if (!force && this.isRecentlyFetched(channel.lastFetchedAt, now)) {
              this.logger.debug(
                `Skipping "${channel.name}": fetched less than 15 min ago`,
              )
              return 0
            }

            const count = await this.refreshChannel(channel, periodDate)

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

      if (newVideoCount > 0) {
        this.events.emitNewVideosAvailable(newVideoCount)
      }
      this.events.emitRefreshComplete(newVideoCount)

      return { newVideos: newVideoCount }
    } finally {
      this.refreshInProgress = false
    }
  }

  updateSchedule(intervalMinutes: number): void {
    try {
      this.scheduler.deleteInterval('rss-refresh')
    } catch {
      // Interval may not exist yet
    }
    const interval = setInterval(
      () => void this.refreshAll(),
      intervalMinutes * 60 * 1000,
    )
    this.scheduler.addInterval('rss-refresh', interval)
    this.logger.log(`RSS refresh interval updated to ${intervalMinutes} minutes`)
  }

  private isRecentlyFetched(lastFetchedAt: Date | null, now: Date): boolean {
    if (!lastFetchedAt) return false
    return now.getTime() - lastFetchedAt.getTime() < RSS_MIN_FETCH_INTERVAL_MS
  }

  private async refreshChannel(
    channel: { id: number; name: string; rssUrl: string },
    periodDate: Date,
  ): Promise<number> {
    const entries = await this.rss.fetchChannelVideos(channel.rssUrl)
    let newCount = 0

    for (const entry of entries) {
      if (entry.publishedAt < periodDate) {
        continue
      }

      const existing = await this.prisma.video.findUnique({
        where: { youtubeId: entry.youtubeId },
        select: { id: true },
      })

      await this.prisma.video.upsert({
        where: { youtubeId: entry.youtubeId },
        update: {
          title: entry.title,
          description: entry.description,
          ...(entry.viewCount != null && { viewCount: entry.viewCount }),
        },
        create: {
          youtubeId: entry.youtubeId,
          channelId: channel.id,
          channelName: channel.name,
          title: entry.title,
          description: entry.description,
          thumbnailUrl: entry.thumbnailUrl,
          publishedAt: entry.publishedAt,
          viewCount: entry.viewCount,
        },
      })

      if (!existing) {
        newCount++
      }
    }

    return newCount
  }
}
