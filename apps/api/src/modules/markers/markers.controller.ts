import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common'
import { ZodValidationPipe } from '@common/pipes/zod-validation.pipe'
import { CreateMarkerDto, UpdateMarkerDto } from '@common/openapi/openapi.dto'
import { CreateMarkerSchema, type Marker, UpdateMarkerSchema } from '@shared/schemas/marker.schema'
import { MarkersService } from '@modules/markers/markers.service'

@Controller('videos/:videoId/markers')
export class MarkersController {
  constructor(private readonly markersService: MarkersService) {}

  @Get()
  async getMarkers(@Param('videoId', ParseIntPipe) videoId: number): Promise<Marker[]> {
    return this.markersService.findMarkers(videoId)
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createMarker(
    @Param('videoId', ParseIntPipe) videoId: number,
    @Body(new ZodValidationPipe(CreateMarkerSchema)) body: CreateMarkerDto,
  ): Promise<Marker> {
    return this.markersService.createMarker(videoId, body)
  }

  @Delete(':markerId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteMarker(
    @Param('videoId', ParseIntPipe) videoId: number,
    @Param('markerId', ParseIntPipe) markerId: number,
  ): Promise<void> {
    return this.markersService.deleteMarker(videoId, markerId)
  }

  @Patch(':markerId')
  @HttpCode(HttpStatus.OK)
  async updateMarker(
    @Param('videoId', ParseIntPipe) videoId: number,
    @Param('markerId', ParseIntPipe) markerId: number,
    @Body(new ZodValidationPipe(UpdateMarkerSchema)) body: UpdateMarkerDto,
  ): Promise<Marker> {
    return this.markersService.updateMarker(videoId, markerId, body)
  }
}
