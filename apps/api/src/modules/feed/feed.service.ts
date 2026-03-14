import { Injectable, Logger, OnModuleInit } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { SchedulerRegistry } from '@nestjs/schedule'
import pLimit from 'p-limit'
import { PrismaService } from '../../database/prisma.service.js'
import { RssService } from './rss.service.js'
import { EventsGateway } from '../../websocket/events.gateway.js'

const RSS_CONCURRENCY = 5
const RSS_MIN_FETCH_INTERVAL_MS = 15 * 60 * 1000 // 15 minutes

export interface RefreshStatus {
  inProgress: boolean
  currentChannel: number
  totalChannels: number
}

@Injectable()
export class FeedService implements OnModuleInit {
  private readonly logger = new Logger(FeedService.name)
  private refreshInProgress = false
  private currentChannel = 0
  private totalChannels = 0

  constructor(
    private readonly prisma: PrismaService,
    private readonly rss: RssService,
    private readonly config: ConfigService,
    private readonly scheduler: SchedulerRegistry,
    private readonly events: EventsGateway,
  ) {}

  async onModuleInit() {
    const intervalMinutes = this.config.get<number>('REFRESH_INTERVAL_MINUTES', 15)
    this.logger.log(`Scheduling RSS refresh every ${intervalMinutes} minutes`)

    const interval = setInterval(
      () => void this.refreshAll(),
      intervalMinutes * 60 * 1000,
    )
    this.scheduler.addInterval('rss-refresh', interval)

    void this.refreshAll()
  }

  getStatus(): RefreshStatus {
    return {
      inProgress: this.refreshInProgress,
      currentChannel: this.currentChannel,
      totalChannels: this.totalChannels,
    }
  }

  async refreshAll(): Promise<{ newVideos: number }> {
    if (this.refreshInProgress) {
      this.logger.warn('Refresh already in progress, skipping')
      return { newVideos: 0 }
    }

    this.refreshInProgress = true
    this.currentChannel = 0
    let newVideoCount = 0

    try {
      const channels = await this.prisma.channel.findMany({
        where: { muted: false },
        orderBy: { name: 'asc' },
      })

      this.totalChannels = channels.length
      this.logger.log(`Starting RSS refresh for ${channels.length} channels`)

      const periodDays = this.config.get<number>('FEED_PERIOD_DAYS', 30)
      const periodDate = new Date()
      periodDate.setDate(periodDate.getDate() - periodDays)

      const now = new Date()
      const limit = pLimit(RSS_CONCURRENCY)

      let processedCount = 0

      const results = await Promise.allSettled(
        channels.map((channel) =>
          limit(async () => {
            if (this.isRecentlyFetched(channel.lastFetchedAt, now)) {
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
            this.currentChannel = ++processedCount
            this.events.emitRefreshProgress(this.currentChannel, this.totalChannels)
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
      this.currentChannel = 0
      this.totalChannels = 0
    }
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
        },
        create: {
          youtubeId: entry.youtubeId,
          channelId: channel.id,
          title: entry.title,
          description: entry.description,
          thumbnailUrl: entry.thumbnailUrl,
          publishedAt: entry.publishedAt,
        },
      })

      if (!existing) {
        newCount++
      }
    }

    return newCount
  }
}
