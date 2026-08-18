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
} from '@nestjs/common'
import { ZodValidationPipe } from '@common/pipes/zod-validation.pipe'
import {
  HideVideoDto,
  MaterializeExternalVideoDto,
  SavePositionDto,
  VideoListQueryDto,
  VideoSuggestionsQueryDto,
} from '@common/openapi/openapi.dto'
import {
  VideoListQuerySchema,
  HideVideoSchema,
  SavePositionSchema,
  MaterializeExternalVideoSchema,
  VideoSuggestionsQuerySchema,
  type VideoListResponse,
  type VideoSuggestionsResponse,
  type Video,
} from '@shared/schemas/video.schema'
import { VideosService } from '@modules/videos/videos.service'
import { VideoActionsService } from '@modules/videos/video-actions.service'
import { SuggestionsService } from '@modules/videos/suggestions.service'

@Controller('videos')
export class VideosController {
  constructor(
    private readonly videosService: VideosService,
    private readonly videoActions: VideoActionsService,
    private readonly suggestions: SuggestionsService,
  ) {}

  @Get()
  async findAll(
    @Query(new ZodValidationPipe(VideoListQuerySchema)) query: VideoListQueryDto,
  ): Promise<VideoListResponse> {
    return this.videosService.findAll(query)
  }

  @Patch(':id/position')
  @HttpCode(HttpStatus.NO_CONTENT)
  async updatePosition(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(SavePositionSchema)) body: SavePositionDto,
  ): Promise<void> {
    return this.videoActions.updatePosition(id, body)
  }

  @Patch(':id/hide')
  async hide(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(HideVideoSchema)) body: HideVideoDto,
  ): Promise<Video> {
    return this.videoActions.hide(id, body.isHidden)
  }

  @Post(':id/like')
  @HttpCode(HttpStatus.NO_CONTENT)
  async likeVideo(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.videoActions.likeVideo(id)
  }

  @Delete(':id/like')
  @HttpCode(HttpStatus.NO_CONTENT)
  async unlikeVideo(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.videoActions.unlikeVideo(id)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteVideo(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.videoActions.delete(id)
  }

  @Get(':id/suggestions')
  async getSuggestions(
    @Param('id', ParseIntPipe) id: number,
    @Query(new ZodValidationPipe(VideoSuggestionsQuerySchema)) query: VideoSuggestionsQueryDto,
  ): Promise<VideoSuggestionsResponse> {
    return this.suggestions.findSuggestions(id, query)
  }

  @Get('external/:youtubeId')
  async getExternalVideo(@Param('youtubeId') youtubeId: string): Promise<Video> {
    return this.videosService.getExternalVideoMetadata(youtubeId)
  }

  @Post('external')
  async materializeExternalVideo(
    @Body(new ZodValidationPipe(MaterializeExternalVideoSchema)) body: MaterializeExternalVideoDto,
  ): Promise<Video> {
    return this.videoActions.materializeExternalVideo(body.youtubeId)
  }

  @Post('backfill-metadata')
  @HttpCode(HttpStatus.ACCEPTED)
  backfillMetadata(): void {
    void this.videoActions.backfillExternalMetadata()
  }

  @Post('backfill-metadata/cancel')
  @HttpCode(HttpStatus.ACCEPTED)
  cancelBackfillMetadata(): void {
    this.videoActions.cancelBackfillExternalMetadata()
  }
}
