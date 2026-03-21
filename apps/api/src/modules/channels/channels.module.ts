import { Module } from '@nestjs/common'
import { FeedModule } from '../feed/feed.module.js'
import { ChannelsController } from './channels.controller.js'
import { ChannelsService } from './channels.service.js'

@Module({
  imports: [FeedModule],
  controllers: [ChannelsController],
  providers: [ChannelsService],
})
export class ChannelsModule {}
