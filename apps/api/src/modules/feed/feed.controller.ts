import { Controller, Get, Post } from '@nestjs/common'
import { FeedService, RefreshStatus } from './feed.service.js'

@Controller('feed')
export class FeedController {
  constructor(private readonly feedService: FeedService) {}

  @Post('refresh')
  async refresh(): Promise<{ newVideos: number }> {
    return this.feedService.refreshAll()
  }

  @Get('refresh/status')
  getRefreshStatus(): RefreshStatus {
    return this.feedService.getStatus()
  }
}
