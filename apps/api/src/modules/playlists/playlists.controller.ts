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
  UseGuards,
} from '@nestjs/common'
import { AuthGuard } from '../../common/guards/auth.guard.js'
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js'
import {
  CreatePlaylistSchema,
  UpdatePlaylistSchema,
  AddVideoToPlaylistSchema,
  AddExternalVideoToPlaylistSchema,
  MoveVideoInPlaylistSchema,
  SetPlaylistThumbnailSchema,
  type Playlist,
  type PlaylistWithVideos,
  type CreatePlaylistDto,
  type UpdatePlaylistDto,
  type AddVideoToPlaylistDto,
  type AddExternalVideoToPlaylistDto,
  type PlaylistVideoResponse,
  type MoveVideoInPlaylistDto,
  type SetPlaylistThumbnailDto,
} from '@shared/schemas/playlist.schema.js'
import { PlaylistsService } from './playlists.service.js'

@Controller('playlists')
@UseGuards(AuthGuard)
export class PlaylistsController {
  constructor(private readonly playlistsService: PlaylistsService) {}

  @Post()
  async create(
    @Body(new ZodValidationPipe(CreatePlaylistSchema)) body: CreatePlaylistDto,
  ): Promise<Playlist> {
    return this.playlistsService.create(body)
  }

  @Get()
  async findAll(): Promise<Playlist[]> {
    return this.playlistsService.findAll()
  }

  @Get('containing-video/:videoId')
  async findPlaylistsContainingVideo(
    @Param('videoId', ParseIntPipe) videoId: number,
  ): Promise<number[]> {
    return this.playlistsService.findPlaylistsContainingVideo(videoId)
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<PlaylistWithVideos> {
    return this.playlistsService.findOne(id)
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(UpdatePlaylistSchema)) body: UpdatePlaylistDto,
  ): Promise<Playlist> {
    return this.playlistsService.update(id, body)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.playlistsService.remove(id)
  }

  @Post(':id/videos')
  async addVideo(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(AddVideoToPlaylistSchema)) body: AddVideoToPlaylistDto,
  ): Promise<PlaylistVideoResponse> {
    return this.playlistsService.addVideo(id, body.videoId)
  }

  @Delete(':id/videos/:videoId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeVideo(
    @Param('id', ParseIntPipe) id: number,
    @Param('videoId', ParseIntPipe) videoId: number,
  ): Promise<void> {
    return this.playlistsService.removeVideo(id, videoId)
  }

  @Post(':id/videos/external')
  async addExternalVideo(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(AddExternalVideoToPlaylistSchema))
    body: AddExternalVideoToPlaylistDto,
  ): Promise<PlaylistVideoResponse> {
    return this.playlistsService.addExternalVideo(id, body.youtubeUrl)
  }

  @Patch(':id/videos/:videoId/position')
  @HttpCode(HttpStatus.NO_CONTENT)
  async moveVideo(
    @Param('id', ParseIntPipe) id: number,
    @Param('videoId', ParseIntPipe) videoId: number,
    @Body(new ZodValidationPipe(MoveVideoInPlaylistSchema)) body: MoveVideoInPlaylistDto,
  ): Promise<void> {
    return this.playlistsService.moveVideo(id, videoId, body.direction)
  }

  @Patch(':id/thumbnail')
  @HttpCode(HttpStatus.NO_CONTENT)
  async setThumbnail(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(SetPlaylistThumbnailSchema)) body: SetPlaylistThumbnailDto,
  ): Promise<void> {
    return this.playlistsService.setThumbnail(id, body.videoId)
  }

  @Delete(':id/thumbnail')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resetThumbnail(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.playlistsService.resetThumbnail(id)
  }
}
