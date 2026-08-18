import { Body, Controller, Post } from '@nestjs/common'
import { z } from 'zod'
import { createZodDto } from 'nestjs-zod'
import { ZodValidationPipe } from '@common/pipes/zod-validation.pipe'
import { FeedService } from '@modules/feed/feed.service'

const RefreshBodySchema = z.object({
  force: z.boolean().optional(),
  channelId: z.string().optional(),
  categoryId: z.number().int().positive().optional(),
})

class RefreshBodyDto extends createZodDto(RefreshBodySchema) {}

@Controller('feed')
export class FeedController {
  constructor(private readonly feedService: FeedService) {}

  @Post('refresh')
  async refresh(
    @Body(new ZodValidationPipe(RefreshBodySchema))
    body: RefreshBodyDto,
  ): Promise<{ newVideos: number }> {
    if (body.channelId) {
      return this.feedService.refreshSingleChannel(body.channelId, body.force ?? false)
    }
    if (body.categoryId) {
      return this.feedService.refreshCategory(body.categoryId, body.force ?? false)
    }
    return this.feedService.refreshAll(body.force ?? false)
  }
}
