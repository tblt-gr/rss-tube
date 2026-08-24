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
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger'
import { ZodValidationPipe } from '@common/pipes/zod-validation.pipe'
import { ParseSlugPipe } from '@common/pipes/parse-slug.pipe'
import {
  AddExternalVideoToPlaylistDto,
  AddVideoToPlaylistDto,
  CreatePlaylistDto,
  MoveVideoInPlaylistDto,
  PlaylistDetailQueryDto,
  PlaylistDetailResponseDto,
  PlaylistListQueryDto,
  PlaylistListResponseDto,
  PlaylistNamesResponseDto,
  PlaylistResponseDto,
  PlaylistVideoIdsResponseDto,
  PlaylistVideoResponseDto,
  PlaylistWithVideosResponseDto,
  ReorderPlaylistDto,
  SetPlaylistThumbnailDto,
  UpdatePlaylistDto,
} from '@common/openapi/openapi.dto'
import {
  AddExternalVideoToPlaylistSchema,
  AddVideoToPlaylistSchema,
  CreatePlaylistSchema,
  MoveVideoInPlaylistSchema,
  type Playlist,
  PlaylistDetailQuerySchema,
  type PlaylistDetailResponse,
  PlaylistListQuerySchema,
  type PlaylistListResponse,
  type PlaylistVideoResponse,
  type PlaylistWithVideos,
  ReorderPlaylistSchema,
  SetPlaylistThumbnailSchema,
  UpdatePlaylistSchema,
} from '@shared/schemas/playlist.schema'
import { PlaylistsService } from '@modules/playlists/playlists.service'

@Controller('playlists')
@ApiBearerAuth()
@ApiTags('playlists')
@ApiExtraModels(
  PlaylistResponseDto,
  PlaylistListResponseDto,
  PlaylistWithVideosResponseDto,
  PlaylistDetailResponseDto,
)
export class PlaylistsController {
  constructor(private readonly playlistsService: PlaylistsService) {}

  @Post()
  @ApiCreatedResponse({ type: PlaylistResponseDto })
  async create(
    @Body(new ZodValidationPipe(CreatePlaylistSchema)) body: CreatePlaylistDto,
  ): Promise<Playlist> {
    return this.playlistsService.create(body)
  }

  @Get()
  @ApiOkResponse({
    schema: {
      oneOf: [
        { type: 'array', items: { $ref: getSchemaPath(PlaylistResponseDto) } },
        { $ref: getSchemaPath(PlaylistListResponseDto) },
      ],
    },
  })
  async findAll(
    @Query(new ZodValidationPipe(PlaylistListQuerySchema)) query: PlaylistListQueryDto,
  ): Promise<Playlist[] | PlaylistListResponse> {
    return this.playlistsService.findAll(query)
  }

  @Get('containing-video/:videoId')
  @ApiOkResponse({ type: PlaylistNamesResponseDto })
  async findPlaylistsContainingVideo(
    @Param('videoId', ParseIntPipe) videoId: number,
  ): Promise<string[]> {
    return this.playlistsService.findPlaylistsContainingVideo(videoId)
  }

  @Get(':slug/video-ids')
  @ApiOkResponse({ type: PlaylistVideoIdsResponseDto })
  async findVideoIds(@Param('slug', ParseSlugPipe) slug: string): Promise<{ ids: number[] }> {
    const ids = await this.playlistsService.findVideoIds(slug)
    return { ids }
  }

  @Get(':slug')
  @ApiOkResponse({
    schema: {
      oneOf: [
        { $ref: getSchemaPath(PlaylistWithVideosResponseDto) },
        { $ref: getSchemaPath(PlaylistDetailResponseDto) },
      ],
    },
  })
  async findOne(
    @Param('slug', ParseSlugPipe) slug: string,
    @Query(new ZodValidationPipe(PlaylistDetailQuerySchema)) query: PlaylistDetailQueryDto,
  ): Promise<PlaylistWithVideos | PlaylistDetailResponse> {
    return this.playlistsService.findOne(slug, query)
  }

  @Patch(':slug')
  @ApiOkResponse({ type: PlaylistResponseDto })
  async update(
    @Param('slug', ParseSlugPipe) slug: string,
    @Body(new ZodValidationPipe(UpdatePlaylistSchema)) body: UpdatePlaylistDto,
  ): Promise<Playlist> {
    return this.playlistsService.update(slug, body)
  }

  @Delete(':slug')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async remove(@Param('slug', ParseSlugPipe) slug: string): Promise<void> {
    return this.playlistsService.remove(slug)
  }

  @Post(':slug/videos')
  @ApiCreatedResponse({ type: PlaylistVideoResponseDto })
  async addVideo(
    @Param('slug', ParseSlugPipe) slug: string,
    @Body(new ZodValidationPipe(AddVideoToPlaylistSchema)) body: AddVideoToPlaylistDto,
  ): Promise<PlaylistVideoResponse> {
    return this.playlistsService.addVideo(slug, body.videoId)
  }

  @Delete(':slug/videos/:videoId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async removeVideo(
    @Param('slug', ParseSlugPipe) slug: string,
    @Param('videoId', ParseIntPipe) videoId: number,
  ): Promise<void> {
    return this.playlistsService.removeVideo(slug, videoId)
  }

  @Post(':slug/videos/external')
  @ApiCreatedResponse({ type: PlaylistVideoResponseDto })
  async addExternalVideo(
    @Param('slug', ParseSlugPipe) slug: string,
    @Body(new ZodValidationPipe(AddExternalVideoToPlaylistSchema))
    body: AddExternalVideoToPlaylistDto,
  ): Promise<PlaylistVideoResponse> {
    return this.playlistsService.addExternalVideo(slug, body.youtubeUrl)
  }

  @Patch(':slug/videos/reorder')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async reorderVideos(
    @Param('slug', ParseSlugPipe) slug: string,
    @Body(new ZodValidationPipe(ReorderPlaylistSchema)) body: ReorderPlaylistDto,
  ): Promise<void> {
    return this.playlistsService.reorderVideos(slug, body.videoIds)
  }

  @Patch(':slug/videos/:videoId/position')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async moveVideo(
    @Param('slug', ParseSlugPipe) slug: string,
    @Param('videoId', ParseIntPipe) videoId: number,
    @Body(new ZodValidationPipe(MoveVideoInPlaylistSchema)) body: MoveVideoInPlaylistDto,
  ): Promise<void> {
    return this.playlistsService.moveVideo(slug, videoId, body.direction)
  }

  @Patch(':slug/thumbnail')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async setThumbnail(
    @Param('slug', ParseSlugPipe) slug: string,
    @Body(new ZodValidationPipe(SetPlaylistThumbnailSchema)) body: SetPlaylistThumbnailDto,
  ): Promise<void> {
    return this.playlistsService.setThumbnail(slug, body.videoId)
  }

  @Delete(':slug/thumbnail')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async resetThumbnail(@Param('slug', ParseSlugPipe) slug: string): Promise<void> {
    return this.playlistsService.resetThumbnail(slug)
  }
}
