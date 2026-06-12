import { Controller, Get, Query, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import { StatsQuerySchema, type StatsQuery, type StatsResponse } from '@shared/schemas/stats.schema'
import { StatsService } from './stats.service.js'

@Controller('stats')
@UseGuards(JwtAuthGuard)
export class StatsController {
  constructor(private readonly statsService: StatsService) {}

  @Get()
  async getStats(
    @Query(new ZodValidationPipe(StatsQuerySchema)) query: StatsQuery,
  ): Promise<StatsResponse> {
    return this.statsService.getStats(query)
  }
}
