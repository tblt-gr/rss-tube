import { Module } from '@nestjs/common'
import { PrismaModule } from '@database/prisma.module'
import { FeedModule } from '@modules/feed/feed.module'
import { SettingsController } from './settings.controller.js'
import { SettingsService } from './settings.service.js'

@Module({
  imports: [PrismaModule, FeedModule],
  controllers: [SettingsController],
  providers: [SettingsService],
  exports: [SettingsService],
})
export class SettingsModule {}
