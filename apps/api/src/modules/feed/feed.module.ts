import { Module } from '@nestjs/common'
import { ScheduleModule } from '@nestjs/schedule'
import { FeedController } from '@modules/feed/feed.controller'
import { FeedService } from '@modules/feed/feed.service'
import { RssService } from '@modules/feed/rss.service'
import { WebsocketModule } from '@websocket/websocket.module'

@Module({
  imports: [WebsocketModule, ScheduleModule],
  controllers: [FeedController],
  providers: [FeedService, RssService],
  exports: [FeedService, RssService],
})
export class FeedModule {}
