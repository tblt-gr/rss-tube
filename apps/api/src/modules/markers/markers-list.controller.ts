import { Controller, Get, Query } from '@nestjs/common'
import { ZodValidationPipe } from '@common/pipes/zod-validation.pipe'
import { MarkerListQueryDto } from '@common/openapi/openapi.dto'
import { MarkerListQuerySchema, type MarkerListResponse } from '@shared/schemas/marker.schema'
import { MarkersService } from '@modules/markers/markers.service'

@Controller('markers')
export class MarkersListController {
  constructor(private readonly markersService: MarkersService) {}

  @Get()
  async getMarkers(
    @Query(new ZodValidationPipe(MarkerListQuerySchema)) query: MarkerListQueryDto,
  ): Promise<MarkerListResponse> {
    return this.markersService.findAllMarkersWithVideos(query)
  }
}
