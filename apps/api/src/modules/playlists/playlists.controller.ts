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
import { ParseSlugPipe } from '../../common/pipes/parse-slug.pipe.js'
import {
  CreatePlaylistSchema,
  UpdatePlaylistSchema,
  AddVideoToPlaylistSchema,
  AddExternalVideoToPlaylistSchema,
  MoveVideoInPlaylistSchema,
  SetPlaylistThumbnailSchema,
  PlaylistDetailQuerySchema,
  PlaylistListQuerySchema,
  type Playlist,
  type PlaylistListQuery,
  type PlaylistListResponse,
  type PlaylistWithVideos,
  type PlaylistDetailQuery,
  type PlaylistDetailResponse,
  type CreatePlaylistDto,
  type UpdatePlaylistDto,
  type AddVideoToPlaylistDto,
  type AddExternalVideoToPlaylistDto,
  type PlaylistVideoResponse,
  type MoveVideoInPlaylistDto,
  type SetPlaylistThumbnailDto,
  ReorderPlaylistSchema,
  type ReorderPlaylistDto,
} from '@shared/schemas/playlist.schema'
import { PlaylistsService } from './playlists.service.js'

@Controller('playlists')
@UseGuards(JwtAuthGuard)
export class PlaylistsController {
  constructor(private readonly playlistsService: PlaylistsService) {}

  @Post()
  async create(
    @Body(new ZodValidationPipe(CreatePlaylistSchema)) body: CreatePlaylistDto,
  ): Promise<Playlist> {
    return this.playlistsService.create(body)
  }

  @Get()
  async findAll(
    @Query(new ZodValidationPipe(PlaylistListQuerySchema)) query: PlaylistListQuery,
  ): Promise<Playlist[] | PlaylistListResponse> {
    return this.playlistsService.findAll(query)
  }

  @Get('containing-video/:videoId')
  async findPlaylistsContainingVideo(
    @Param('videoId', ParseIntPipe) videoId: number,
  ): Promise<string[]> {
    return this.playlistsService.findPlaylistsContainingVideo(videoId)
  }

  @Get(':slug/video-ids')
  async findVideoIds(@Param('slug', ParseSlugPipe) slug: string): Promise<{ ids: number[] }> {
    const ids = await this.playlistsService.findVideoIds(slug)
    return { ids }
  }

  @Get(':slug')
  async findOne(
    @Param('slug', ParseSlugPipe) slug: string,
    @Query(new ZodValidationPipe(PlaylistDetailQuerySchema)) query: PlaylistDetailQuery,
  ): Promise<PlaylistWithVideos | PlaylistDetailResponse> {
    return this.playlistsService.findOne(slug, query)
  }

  @Patch(':slug')
  async update(
    @Param('slug', ParseSlugPipe) slug: string,
    @Body(new ZodValidationPipe(UpdatePlaylistSchema)) body: UpdatePlaylistDto,
  ): Promise<Playlist> {
    return this.playlistsService.update(slug, body)
  }

  @Delete(':slug')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('slug', ParseSlugPipe) slug: string): Promise<void> {
    return this.playlistsService.remove(slug)
  }

  @Post(':slug/videos')
  async addVideo(
    @Param('slug', ParseSlugPipe) slug: string,
    @Body(new ZodValidationPipe(AddVideoToPlaylistSchema)) body: AddVideoToPlaylistDto,
  ): Promise<PlaylistVideoResponse> {
    return this.playlistsService.addVideo(slug, body.videoId)
  }

  @Delete(':slug/videos/:videoId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeVideo(
    @Param('slug', ParseSlugPipe) slug: string,
    @Param('videoId', ParseIntPipe) videoId: number,
  ): Promise<void> {
    return this.playlistsService.removeVideo(slug, videoId)
  }

  @Post(':slug/videos/external')
  async addExternalVideo(
    @Param('slug', ParseSlugPipe) slug: string,
    @Body(new ZodValidationPipe(AddExternalVideoToPlaylistSchema))
    body: AddExternalVideoToPlaylistDto,
  ): Promise<PlaylistVideoResponse> {
    return this.playlistsService.addExternalVideo(slug, body.youtubeUrl)
  }

  @Patch(':slug/videos/reorder')
  @HttpCode(HttpStatus.NO_CONTENT)
  async reorderVideos(
    @Param('slug', ParseSlugPipe) slug: string,
    @Body(new ZodValidationPipe(ReorderPlaylistSchema)) body: ReorderPlaylistDto,
  ): Promise<void> {
    return this.playlistsService.reorderVideos(slug, body.videoIds)
  }

  @Patch(':slug/videos/:videoId/position')
  @HttpCode(HttpStatus.NO_CONTENT)
  async moveVideo(
    @Param('slug', ParseSlugPipe) slug: string,
    @Param('videoId', ParseIntPipe) videoId: number,
    @Body(new ZodValidationPipe(MoveVideoInPlaylistSchema)) body: MoveVideoInPlaylistDto,
  ): Promise<void> {
    return this.playlistsService.moveVideo(slug, videoId, body.direction)
  }

  @Patch(':slug/thumbnail')
  @HttpCode(HttpStatus.NO_CONTENT)
  async setThumbnail(
    @Param('slug', ParseSlugPipe) slug: string,
    @Body(new ZodValidationPipe(SetPlaylistThumbnailSchema)) body: SetPlaylistThumbnailDto,
  ): Promise<void> {
    return this.playlistsService.setThumbnail(slug, body.videoId)
  }

  @Delete(':slug/thumbnail')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resetThumbnail(@Param('slug', ParseSlugPipe) slug: string): Promise<void> {
    return this.playlistsService.resetThumbnail(slug)
  }
}
