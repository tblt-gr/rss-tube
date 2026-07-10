import { Module } from '@nestjs/common'
import { FeedModule } from '@modules/feed/feed.module'
import { SettingsModule } from '@modules/settings/settings.module'
import { YoutubeModule } from '@modules/youtube/youtube.module'
import { WebsocketModule } from '@websocket/websocket.module'
import { ChannelsController } from '@modules/channels/channels.controller'
import { ChannelsService } from '@modules/channels/channels.service'

@Module({
  imports: [FeedModule, SettingsModule, YoutubeModule, WebsocketModule],
  controllers: [ChannelsController],
  providers: [ChannelsService],
})
export class ChannelsModule {}
