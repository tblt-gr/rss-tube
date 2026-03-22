import { Body, Controller, Post, UseGuards } from '@nestjs/common'
import { AuthGuard } from '../../common/guards/auth.guard.js'
import { FeedService } from './feed.service.js'

@Controller('feed')
@UseGuards(AuthGuard)
export class FeedController {
  constructor(private readonly feedService: FeedService) {}

  @Post('refresh')
  async refresh(@Body() body: { force?: boolean }): Promise<{ newVideos: number }> {
    return this.feedService.refreshAll(body.force ?? false)
  }
}
