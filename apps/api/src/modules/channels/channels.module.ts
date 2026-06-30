import { Module } from '@nestjs/common'
import { FeedModule } from '@modules/feed/feed.module'
import { SettingsModule } from '@modules/settings/settings.module'
import { YoutubeModule } from '@modules/youtube/youtube.module'
import { ChannelsController } from './channels.controller.js'
import { ChannelsService } from './channels.service.js'

@Module({
  imports: [FeedModule, SettingsModule, YoutubeModule],
  controllers: [ChannelsController],
  providers: [ChannelsService],
})
export class ChannelsModule {}
