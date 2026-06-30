import { Module } from '@nestjs/common'
import { PrismaModule } from '@database/prisma.module'
import { FeedModule } from '@modules/feed/feed.module'
import { SettingsController } from '@modules/settings/settings.controller'
import { SettingsService } from '@modules/settings/settings.service'

@Module({
  imports: [PrismaModule, FeedModule],
  controllers: [SettingsController],
  providers: [SettingsService],
  exports: [SettingsService],
})
export class SettingsModule {}
