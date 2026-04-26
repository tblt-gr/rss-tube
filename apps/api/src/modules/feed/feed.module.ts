import { Module } from '@nestjs/common'
import { ScheduleModule } from '@nestjs/schedule'
import { FeedController } from './feed.controller.js'
import { FeedService } from './feed.service.js'
import { RssService } from './rss.service.js'
import { WebsocketModule } from '../../websocket/websocket.module.js'

@Module({
  imports: [WebsocketModule, ScheduleModule],
  controllers: [FeedController],
  providers: [FeedService, RssService],
  exports: [FeedService, RssService],
})
export class FeedModule {}
