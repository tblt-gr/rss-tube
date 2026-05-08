import { Controller, Get, UseGuards } from '@nestjs/common'
import { AuthGuard } from '../../common/guards/auth.guard.js'
import type { MarkerWithVideo } from '@shared/schemas/marker.schema'
import { MarkersService } from './markers.service.js'

@Controller('markers')
@UseGuards(AuthGuard)
export class MarkersListController {
  constructor(private readonly markersService: MarkersService) {}

  @Get()
  async getMarkers(): Promise<MarkerWithVideo[]> {
    return this.markersService.findAllMarkersWithVideos()
  }
}
