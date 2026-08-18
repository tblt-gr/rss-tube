import { Controller, Get, Query } from '@nestjs/common'
import { ZodValidationPipe } from '@common/pipes/zod-validation.pipe'
import { StatsQueryDto } from '@common/openapi/openapi.dto'
import { StatsQuerySchema, type StatsResponse } from '@shared/schemas/stats.schema'
import { StatsService } from '@modules/stats/stats.service'

@Controller('stats')
export class StatsController {
  constructor(private readonly statsService: StatsService) {}

  @Get()
  async getStats(
    @Query(new ZodValidationPipe(StatsQuerySchema)) query: StatsQueryDto,
  ): Promise<StatsResponse> {
    return this.statsService.getStats(query)
  }
}
