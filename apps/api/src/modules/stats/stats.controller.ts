import { Controller, Get, Query } from '@nestjs/common'
import { ZodValidationPipe } from '@common/pipes/zod-validation.pipe'
import { StatsQuerySchema, type StatsQuery, type StatsResponse } from '@shared/schemas/stats.schema'
import { StatsService } from '@modules/stats/stats.service'

@Controller('stats')
export class StatsController {
  constructor(private readonly statsService: StatsService) {}

  @Get()
  async getStats(
    @Query(new ZodValidationPipe(StatsQuerySchema)) query: StatsQuery,
  ): Promise<StatsResponse> {
    return this.statsService.getStats(query)
  }
}
