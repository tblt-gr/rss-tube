import { Body, Controller, Post, UseGuards } from '@nestjs/common'
import { z } from 'zod'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import { FeedService } from './feed.service.js'

const RefreshBodySchema = z.object({ force: z.boolean().optional() })

@Controller('feed')
@UseGuards(JwtAuthGuard)
export class FeedController {
  constructor(private readonly feedService: FeedService) {}

  @Post('refresh')
  async refresh(
    @Body(new ZodValidationPipe(RefreshBodySchema)) body: { force?: boolean },
  ): Promise<{ newVideos: number }> {
    return this.feedService.refreshAll(body.force ?? false)
  }
}
