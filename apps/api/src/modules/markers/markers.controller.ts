import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import {
  CreateMarkerSchema,
  type Marker,
  type CreateMarkerDto,
} from '@shared/schemas/marker.schema'
import { MarkersService } from './markers.service.js'

@Controller('videos/:videoId/markers')
@UseGuards(JwtAuthGuard)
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
}
