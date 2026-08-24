import { Body, Controller, Post } from '@nestjs/common'
import { ApiBearerAuth, ApiCreatedResponse, ApiTags } from '@nestjs/swagger'
import { z } from 'zod'
import { createZodDto } from 'nestjs-zod'
import { ZodValidationPipe } from '@common/pipes/zod-validation.pipe'
import { RefreshResultResponseDto } from '@common/openapi/openapi.dto'
import { FeedService } from '@modules/feed/feed.service'

const RefreshBodySchema = z.object({
  force: z.boolean().optional(),
  channelId: z.string().optional(),
  categoryId: z.number().int().positive().optional(),
})

class RefreshBodyDto extends createZodDto(RefreshBodySchema) {}

@Controller('feed')
@ApiBearerAuth()
@ApiTags('feed')
export class FeedController {
  constructor(private readonly feedService: FeedService) {}

  @Post('refresh')
  @ApiCreatedResponse({ type: RefreshResultResponseDto })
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
