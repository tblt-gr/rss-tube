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
  Query,
  UseGuards,
} from '@nestjs/common'
import { AuthGuard } from '../../common/guards/auth.guard.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import {
  VideoListQuerySchema,
  HideVideoSchema,
  SavePositionSchema,
  type VideoListQuery,
  type VideoListResponse,
  type Video,
  type HideVideoDto,
  type SavePositionDto,
} from '@shared/schemas/video.schema.js'
import {
  CreateMarkerSchema,
  type Marker,
  type CreateMarkerDto,
} from '@shared/schemas/marker.schema.js'
import { VideosService } from './videos.service.js'

@Controller('videos')
@UseGuards(AuthGuard)
export class VideosController {
  constructor(private readonly videosService: VideosService) {}

  @Get()
  async findAll(
    @Query(new ZodValidationPipe(VideoListQuerySchema)) query: VideoListQuery,
  ): Promise<VideoListResponse> {
    return this.videosService.findAll(query)
  }

  @Patch(':id/position')
  @HttpCode(HttpStatus.NO_CONTENT)
  async updatePosition(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(SavePositionSchema)) body: SavePositionDto,
  ): Promise<void> {
    return this.videosService.updatePosition(id, body)
  }

  @Patch(':id/hide')
  async hide(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(HideVideoSchema)) body: HideVideoDto,
  ): Promise<Video> {
    return this.videosService.hide(id, body.isHidden)
  }

  @Get(':videoId/markers')
  async getMarkers(@Param('videoId', ParseIntPipe) videoId: number): Promise<Marker[]> {
    return this.videosService.findMarkers(videoId)
  }

  @Post(':videoId/markers')
  @HttpCode(HttpStatus.CREATED)
  async createMarker(
    @Param('videoId', ParseIntPipe) videoId: number,
    @Body(new ZodValidationPipe(CreateMarkerSchema)) body: CreateMarkerDto,
  ): Promise<Marker> {
    return this.videosService.createMarker(videoId, body)
  }

  @Delete(':videoId/markers/:markerId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteMarker(
    @Param('videoId', ParseIntPipe) videoId: number,
    @Param('markerId', ParseIntPipe) markerId: number,
  ): Promise<void> {
    return this.videosService.deleteMarker(videoId, markerId)
  }
}
