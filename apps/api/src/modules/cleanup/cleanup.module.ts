import { Module } from '@nestjs/common'
import { ScheduleModule } from '@nestjs/schedule'
import { PrismaModule } from '@database/prisma.module'
import { FeedModule } from '@modules/feed/feed.module'
import { CleanupService } from '@modules/cleanup/cleanup.service'

@Module({
  imports: [PrismaModule, FeedModule, ScheduleModule],
  providers: [CleanupService],
})
export class CleanupModule {}
