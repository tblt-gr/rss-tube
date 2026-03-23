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
  type CreatePlaylistDto,
  type Playlist,
  type UpdatePlaylistDto,
} from '@shared/schemas/playlist.schema.js'
import type { Video } from '@shared/schemas/video.schema.js'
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

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<Playlist> {
    return this.playlistsService.findOne(id)
  }

  @Get(':id/items')
  async findItems(@Param('id', ParseIntPipe) id: number): Promise<Video[]> {
    return this.playlistsService.findItems(id)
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
}
