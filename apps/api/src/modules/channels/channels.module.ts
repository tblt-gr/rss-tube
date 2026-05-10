import { Module } from '@nestjs/common'
import { FeedModule } from '../feed/feed.module.js'
import { SettingsModule } from '../settings/settings.module.js'
import { YoutubeModule } from '../youtube/youtube.module.js'
import { ChannelsController } from './channels.controller.js'
import { ChannelsService } from './channels.service.js'

@Module({
  imports: [FeedModule, SettingsModule, YoutubeModule],
  controllers: [ChannelsController],
  providers: [ChannelsService],
})
export class ChannelsModule {}
