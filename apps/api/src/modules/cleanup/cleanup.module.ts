import { Module } from '@nestjs/common'
import { ScheduleModule } from '@nestjs/schedule'
import { PrismaModule } from '../../database/prisma.module.js'
import { FeedModule } from '../feed/feed.module.js'
import { CleanupService } from './cleanup.service.js'

@Module({
  imports: [PrismaModule, FeedModule, ScheduleModule],
  providers: [CleanupService],
})
export class CleanupModule {}
