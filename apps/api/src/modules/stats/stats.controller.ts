import { Controller, Get, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { ZodValidationPipe } from '@common/pipes/zod-validation.pipe'
import { StatsQueryDto, StatsResponseDto } from '@common/openapi/openapi.dto'
import { StatsQuerySchema, type StatsResponse } from '@shared/schemas/stats.schema'
import { StatsService } from '@modules/stats/stats.service'

@Controller('stats')
@ApiBearerAuth()
@ApiTags('stats')
export class StatsController {
  constructor(private readonly statsService: StatsService) {}

  @Get()
  @ApiOkResponse({ type: StatsResponseDto })
  async getStats(
    @Query(new ZodValidationPipe(StatsQuerySchema)) query: StatsQueryDto,
  ): Promise<StatsResponse> {
    return this.statsService.getStats(query)
  }
}
