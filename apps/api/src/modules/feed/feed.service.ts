import { Injectable, Logger, OnModuleInit } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { SchedulerRegistry } from '@nestjs/schedule'
import { PrismaService } from '../../database/prisma.service.js'
import { RssService } from './rss.service.js'
import { EventsGateway } from '../../websocket/events.gateway.js'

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

      for (const channel of channels) {
        this.currentChannel++
        this.events.emitRefreshProgress(this.currentChannel, this.totalChannels)

        try {
          const count = await this.refreshChannel(channel, periodDate)
          newVideoCount += count
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          this.logger.warn(
            `Failed to fetch RSS for channel "${channel.name}" (id=${channel.id}): ${message}`,
          )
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
      })

      if (existing) {
        await this.prisma.video.update({
          where: { youtubeId: entry.youtubeId },
          data: {
            title: entry.title,
            description: entry.description,
          },
        })
      } else {
        await this.prisma.video.create({
          data: {
            youtubeId: entry.youtubeId,
            channelId: channel.id,
            title: entry.title,
            description: entry.description,
            thumbnailUrl: entry.thumbnailUrl,
            publishedAt: entry.publishedAt,
          },
        })
        newCount++
      }
    }

    return newCount
  }
}
