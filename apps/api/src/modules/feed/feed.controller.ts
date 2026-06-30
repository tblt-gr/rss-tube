import { Body, Controller, Post } from '@nestjs/common'
import { z } from 'zod'
import { ZodValidationPipe } from '@common/pipes/zod-validation.pipe'
import { FeedService } from '@modules/feed/feed.service'

const RefreshBodySchema = z.object({ force: z.boolean().optional() })

@Controller('feed')
export class FeedController {
  constructor(private readonly feedService: FeedService) {}

  @Post('refresh')
  async refresh(
    @Body(new ZodValidationPipe(RefreshBodySchema)) body: { force?: boolean },
  ): Promise<{ newVideos: number }> {
    return this.feedService.refreshAll(body.force ?? false)
  }
}
