import { Controller, Get, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { ZodValidationPipe } from '@common/pipes/zod-validation.pipe'
import { MarkerListQueryDto, MarkerListResponseDto } from '@common/openapi/openapi.dto'
import { MarkerListQuerySchema, type MarkerListResponse } from '@shared/schemas/marker.schema'
import { MarkersService } from '@modules/markers/markers.service'

@Controller('markers')
@ApiBearerAuth()
@ApiTags('markers')
export class MarkersListController {
  constructor(private readonly markersService: MarkersService) {}

  @Get()
  @ApiOkResponse({ type: MarkerListResponseDto })
  async getMarkers(
    @Query(new ZodValidationPipe(MarkerListQuerySchema)) query: MarkerListQueryDto,
  ): Promise<MarkerListResponse> {
    return this.markersService.findAllMarkersWithVideos(query)
  }
}
