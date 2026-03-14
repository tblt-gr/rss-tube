import { Body, Controller, Get, Param, ParseIntPipe, Patch, Query, UseGuards } from '@nestjs/common'
import { AuthGuard } from '../../common/guards/auth.guard.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import {
  VideoListQuerySchema,
  HideVideoSchema,
  type VideoListQuery,
  type VideoListResponse,
  type Video,
  type HideVideoDto,
} from '@shared/schemas/video.schema.js'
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

  @Patch(':id/hide')
  async hide(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(HideVideoSchema)) body: HideVideoDto,
  ): Promise<Video> {
    return this.videosService.hide(id, body.isHidden)
  }
}
