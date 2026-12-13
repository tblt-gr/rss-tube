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
import {
  ApiAcceptedResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger'
import { ZodValidationPipe } from '@common/pipes/zod-validation.pipe'
import {
  HideVideoDto,
  MaterializeExternalVideoDto,
  SavePositionDto,
  VideoCountQueryDto,
  VideoCountResponseDto,
  VideoListQueryDto,
  VideoListResponseDto,
  VideoResponseDto,
  VideoSuggestionsQueryDto,
  VideoSuggestionsResponseDto,
} from '@common/openapi/openapi.dto'
import {
  HideVideoSchema,
  MaterializeExternalVideoSchema,
  SavePositionSchema,
  type Video,
  VideoCountQuerySchema,
  type VideoCountResponse,
  VideoListQuerySchema,
  type VideoListResponse,
  VideoSuggestionsQuerySchema,
  type VideoSuggestionsResponse,
} from '@shared/schemas/video.schema'
import { VideosService } from '@modules/videos/videos.service'
import { VideoActionsService } from '@modules/videos/video-actions.service'
import { SuggestionsService } from '@modules/videos/suggestions.service'

@Controller('videos')
@ApiBearerAuth()
@ApiTags('videos')
export class VideosController {
  constructor(
    private readonly videosService: VideosService,
    private readonly videoActions: VideoActionsService,
    private readonly suggestions: SuggestionsService,
  ) {}

  @Get()
  @ApiOkResponse({ type: VideoListResponseDto })
  async findAll(
    @Query(new ZodValidationPipe(VideoListQuerySchema)) query: VideoListQueryDto,
  ): Promise<VideoListResponse> {
    return this.videosService.findAll(query)
  }

  @Get('count')
  @ApiOkResponse({ type: VideoCountResponseDto })
  async count(
    @Query(new ZodValidationPipe(VideoCountQuerySchema)) query: VideoCountQueryDto,
  ): Promise<VideoCountResponse> {
    return this.videosService.count(query)
  }

  @Patch(':id/position')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async updatePosition(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(SavePositionSchema)) body: SavePositionDto,
  ): Promise<void> {
    return this.videoActions.updatePosition(id, body)
  }

  @Patch(':id/hide')
  @ApiOkResponse({ type: VideoResponseDto })
  async hide(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(HideVideoSchema)) body: HideVideoDto,
  ): Promise<Video> {
    return this.videoActions.hide(id, body.isHidden)
  }

  @Post(':id/like')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async likeVideo(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.videoActions.likeVideo(id)
  }

  @Delete(':id/like')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async unlikeVideo(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.videoActions.unlikeVideo(id)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async deleteVideo(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.videoActions.delete(id)
  }

  @Get(':id/suggestions')
  @ApiOkResponse({ type: VideoSuggestionsResponseDto })
  async getSuggestions(
    @Param('id', ParseIntPipe) id: number,
    @Query(new ZodValidationPipe(VideoSuggestionsQuerySchema)) query: VideoSuggestionsQueryDto,
  ): Promise<VideoSuggestionsResponse> {
    return this.suggestions.findSuggestions(id, query)
  }

  @Get('external/:youtubeId')
  @ApiOkResponse({ type: VideoResponseDto })
  async getExternalVideo(@Param('youtubeId') youtubeId: string): Promise<Video> {
    return this.videosService.getExternalVideoMetadata(youtubeId)
  }

  @Post('external')
  @ApiCreatedResponse({ type: VideoResponseDto })
  async materializeExternalVideo(
    @Body(new ZodValidationPipe(MaterializeExternalVideoSchema)) body: MaterializeExternalVideoDto,
  ): Promise<Video> {
    return this.videoActions.materializeExternalVideo(body.youtubeId)
  }

  @Post('backfill-metadata')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiAcceptedResponse()
  backfillMetadata(): void {
    void this.videoActions.backfillExternalMetadata()
  }

  @Post('backfill-metadata/cancel')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiAcceptedResponse()
  cancelBackfillMetadata(): void {
    this.videoActions.cancelBackfillExternalMetadata()
  }
}
