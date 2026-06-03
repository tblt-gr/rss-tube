import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { SchedulerRegistry } from '@nestjs/schedule'
import { PrismaService } from '../../database/prisma.service.js'
import { DEFAULT_USER_ID } from '../../common/default-user.js'
import { FeedService } from '../feed/feed.service.js'

const CLEANUP_INTERVAL_KEY = 'video-cleanup'
const CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000

@Injectable()
export class CleanupService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CleanupService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly feedService: FeedService,
    private readonly scheduler: SchedulerRegistry,
  ) {}

  onModuleInit() {
    void this.runCleanup()
    if (this.scheduler.doesExist('interval', CLEANUP_INTERVAL_KEY)) {
      this.scheduler.deleteInterval(CLEANUP_INTERVAL_KEY)
    }
    const interval = setInterval(() => void this.runCleanup(), CLEANUP_INTERVAL_MS)
    this.scheduler.addInterval(CLEANUP_INTERVAL_KEY, interval)
  }

  onModuleDestroy() {
    if (this.scheduler.doesExist('interval', CLEANUP_INTERVAL_KEY)) {
      this.scheduler.deleteInterval(CLEANUP_INTERVAL_KEY)
    }
  }

  async runCleanup(): Promise<void> {
    const settings = await this.prisma.settings.findUnique({ where: { userId: DEFAULT_USER_ID } })
    if (!settings?.autoDeleteEnabled) return
    if (this.feedService.isRefreshInProgress()) {
      this.logger.warn('Skipping cleanup: RSS refresh in progress')
      return
    }
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - settings.feedPeriodDays)

    const where = {
      publishedAt: { lt: cutoffDate },
      progress: {
        some: {
          userId: DEFAULT_USER_ID,
          isHidden: true,
          watchedAt: null,
          position: null,
        },
        none: { userId: { not: DEFAULT_USER_ID } },
      },
      playlistItems: { none: {} },
      markers: { none: {} },
    }

    const BATCH_SIZE = 500
    let totalDeleted = 0

    while (true) {
      const ids = await this.prisma.video.findMany({
        where,
        select: { id: true },
        take: BATCH_SIZE,
      })
      if (ids.length === 0) break
      const { count } = await this.prisma.video.deleteMany({
        where: { ...where, id: { in: ids.map((v) => v.id) } },
      })
      if (count === 0) break
      totalDeleted += count
      this.logger.log(`Cleanup batch deleted ${count} video(s) (total so far: ${totalDeleted})`)
    }

    this.logger.log(`Cleanup complete: deleted ${totalDeleted} video(s)`)
  }
}
