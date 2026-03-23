import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common'
import type {
  CreatePlaylistDto,
  Playlist,
  UpdatePlaylistDto,
} from '@shared/schemas/playlist.schema.js'
import type { Video } from '@shared/schemas/video.schema.js'
import { PrismaService } from '../../database/prisma.service.js'

const WATCH_LATER_NAME = 'À regarder plus tard'

@Injectable()
export class PlaylistsService implements OnModuleInit {
  private readonly logger = new Logger(PlaylistsService.name)

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    const existing = await this.prisma.playlist.findFirst({
      where: { isDefault: true },
    })
    if (!existing) {
      await this.prisma.playlist.create({
        data: { name: WATCH_LATER_NAME, isDefault: true },
      })
      this.logger.log('Default "Watch Later" playlist created')
    }
  }

  async create(dto: CreatePlaylistDto): Promise<Playlist> {
    const existing = await this.prisma.playlist.findUnique({ where: { name: dto.name } })
    if (existing) {
      throw new BadRequestException('A playlist with this name already exists')
    }
    const playlist = await this.prisma.playlist.create({
      data: { name: dto.name },
      include: { items: { select: { video: { select: { thumbnailUrl: true } } }, take: 1 } },
    })
    return this.toDto(playlist)
  }

  async findAll(): Promise<Playlist[]> {
    const playlists = await this.prisma.playlist.findMany({
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
      include: {
        _count: { select: { items: true } },
        items: {
          select: { video: { select: { thumbnailUrl: true } } },
          orderBy: { position: 'asc' },
          take: 1,
        },
      },
    })
    return playlists.map((p) => this.toDto(p))
  }

  async findOne(id: number): Promise<Playlist> {
    const playlist = await this.prisma.playlist.findUnique({
      where: { id },
      include: {
        _count: { select: { items: true } },
        items: {
          select: { video: { select: { thumbnailUrl: true } } },
          orderBy: { position: 'asc' },
          take: 1,
        },
      },
    })
    if (!playlist) {
      throw new NotFoundException(`Playlist with id ${id} not found`)
    }
    return this.toDto(playlist)
  }

  async update(id: number, dto: UpdatePlaylistDto): Promise<Playlist> {
    const playlist = await this.prisma.playlist.findUnique({ where: { id } })
    if (!playlist) {
      throw new NotFoundException(`Playlist with id ${id} not found`)
    }
    if (dto.name && dto.name !== playlist.name) {
      const duplicate = await this.prisma.playlist.findUnique({ where: { name: dto.name } })
      if (duplicate) {
        throw new BadRequestException('A playlist with this name already exists')
      }
    }
    const updated = await this.prisma.playlist.update({
      where: { id },
      data: { name: dto.name },
      include: {
        _count: { select: { items: true } },
        items: {
          select: { video: { select: { thumbnailUrl: true } } },
          orderBy: { position: 'asc' },
          take: 1,
        },
      },
    })
    return this.toDto(updated)
  }

  async findItems(id: number): Promise<Video[]> {
    const playlist = await this.prisma.playlist.findUnique({ where: { id } })
    if (!playlist) {
      throw new NotFoundException(`Playlist with id ${id} not found`)
    }
    const items = await this.prisma.playlistItem.findMany({
      where: { playlistId: id },
      orderBy: { position: 'asc' },
      include: {
        video: {
          include: { channel: true },
        },
      },
    })
    return items.map((item) => ({
      id: item.video.id,
      youtubeId: item.video.youtubeId,
      channelId: item.video.channelId,
      channelName: item.video.channel.name,
      channelYoutubeUrl: null,
      title: item.video.title,
      description: item.video.description,
      thumbnailUrl: item.video.thumbnailUrl,
      publishedAt: item.video.publishedAt.toISOString(),
      duration: item.video.duration,
      isHidden: item.video.isHidden,
      isShort: item.video.isShort,
      isLive: item.video.isLive,
      watchedAt: item.video.watchedAt?.toISOString() ?? null,
      savedPosition: item.video.savedPosition,
      createdAt: item.video.createdAt.toISOString(),
    }))
  }

  async remove(id: number): Promise<void> {
    const playlist = await this.prisma.playlist.findUnique({ where: { id } })
    if (!playlist) {
      throw new NotFoundException(`Playlist with id ${id} not found`)
    }
    if (playlist.isDefault) {
      throw new BadRequestException('Cannot delete the default playlist')
    }
    await this.prisma.playlist.delete({ where: { id } })
  }

  private toDto(
    playlist: {
      id: number
      name: string
      isDefault: boolean
      createdAt: Date
      updatedAt: Date
      _count?: { items: number }
      items?: { video: { thumbnailUrl: string | null } }[]
    },
  ): Playlist {
    return {
      id: playlist.id,
      name: playlist.name,
      isDefault: playlist.isDefault,
      createdAt: playlist.createdAt.toISOString(),
      updatedAt: playlist.updatedAt.toISOString(),
      videoCount: playlist._count?.items ?? 0,
      thumbnailUrl: playlist.items?.[0]?.video.thumbnailUrl ?? null,
    }
  }
}
