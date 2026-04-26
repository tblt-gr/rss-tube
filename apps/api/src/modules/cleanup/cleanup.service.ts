import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { SchedulerRegistry } from '@nestjs/schedule'
import { PrismaService } from '../../database/prisma.service.js'
import { FeedService } from '../feed/feed.service.js'

const CLEANUP_INTERVAL_KEY = 'video-cleanup'
const CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000
const STARTUP_DELAY_MS = 10 * 60 * 1000

@Injectable()
export class CleanupService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CleanupService.name)
  private startupTimeout: ReturnType<typeof setTimeout> | null = null

  constructor(
    private readonly prisma: PrismaService,
    private readonly feedService: FeedService,
    private readonly scheduler: SchedulerRegistry,
  ) {}

  onModuleInit() {
    this.startupTimeout = setTimeout(() => {
      void this.runCleanup()
      const interval = setInterval(() => void this.runCleanup(), CLEANUP_INTERVAL_MS)
      this.scheduler.addInterval(CLEANUP_INTERVAL_KEY, interval)
    }, STARTUP_DELAY_MS)
  }

  onModuleDestroy() {
    if (this.startupTimeout) clearTimeout(this.startupTimeout)
    if (this.scheduler.doesExist('interval', CLEANUP_INTERVAL_KEY)) {
      this.scheduler.deleteInterval(CLEANUP_INTERVAL_KEY)
    }
  }

  async runCleanup(): Promise<void> {
    const settings = await this.prisma.settings.findUnique({ where: { id: 1 } })
    if (!settings?.autoDeleteEnabled) return
    if (this.feedService.isRefreshInProgress()) {
      this.logger.warn('Skipping cleanup: RSS refresh in progress')
      return
    }
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - settings.feedPeriodDays)
    const { count } = await this.prisma.video.deleteMany({
      where: {
        isHidden: true,
        publishedAt: { lt: cutoffDate },
        savedPosition: null,
        playlistItems: { none: {} },
        markers: { none: {} },
      },
    })
    this.logger.log(`Cleanup deleted ${count} video(s)`)
  }
}
