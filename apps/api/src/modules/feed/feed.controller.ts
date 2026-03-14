import { Controller, Get, Post, UseGuards } from '@nestjs/common'
import type { RefreshResult, RefreshStatus } from 'shared'
import { AuthGuard } from '../../common/guards/auth.guard.js'
import { FeedService } from './feed.service.js'

@Controller('feed')
@UseGuards(AuthGuard)
export class FeedController {
  constructor(private readonly feedService: FeedService) {}

  @Post('refresh')
  async refresh(): Promise<RefreshResult> {
    return this.feedService.refreshAll()
  }

  @Get('refresh/status')
  getRefreshStatus(): RefreshStatus {
    return this.feedService.getStatus()
  }
}
