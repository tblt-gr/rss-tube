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
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import {
  VideoListQuerySchema,
  HideVideoSchema,
  SavePositionSchema,
  type VideoListQuery,
  type VideoListResponse,
  type VideoSuggestionsResponse,
  type Video,
  type HideVideoDto,
  type SavePositionDto,
} from '@shared/schemas/video.schema'
import { VideosService } from './videos.service.js'

@Controller('videos')
@UseGuards(JwtAuthGuard)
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

  @Post(':id/like')
  @HttpCode(HttpStatus.NO_CONTENT)
  async likeVideo(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.videosService.likeVideo(id)
  }

  @Delete(':id/like')
  @HttpCode(HttpStatus.NO_CONTENT)
  async unlikeVideo(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.videosService.unlikeVideo(id)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteVideo(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.videosService.delete(id)
  }

  @Get(':id/suggestions')
  async getSuggestions(@Param('id', ParseIntPipe) id: number): Promise<VideoSuggestionsResponse> {
    return this.videosService.findSuggestions(id)
  }
}
