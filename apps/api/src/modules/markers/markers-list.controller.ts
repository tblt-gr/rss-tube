import { Controller, Get, Query } from '@nestjs/common'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import {
  MarkerListQuerySchema,
  type MarkerListQuery,
  type MarkerListResponse,
} from '@shared/schemas/marker.schema'
import { MarkersService } from './markers.service.js'

@Controller('markers')
export class MarkersListController {
  constructor(private readonly markersService: MarkersService) {}

  @Get()
  async getMarkers(
    @Query(new ZodValidationPipe(MarkerListQuerySchema)) query: MarkerListQuery,
  ): Promise<MarkerListResponse> {
    return this.markersService.findAllMarkersWithVideos(query)
  }
}
