import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import type { VideoListQuery, VideoListResponse, Video, SavePositionDto } from '@shared/schemas/video.schema'
import { LIKES_SLUG } from '@shared/constants'
import { ErrorCode } from '@shared/errors'
import { PrismaService } from '../../database/prisma.service.js'
import { videoToDto } from './video.mapper.js'

@Injectable()
export class VideosService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: VideoListQuery): Promise<VideoListResponse> {
    const where: Prisma.VideoWhereInput = {
      isHidden: false,
      channel: { muted: false },
    }

    if (query.categoryId) {
      where.channel = { ...where.channel as object, categoryId: query.categoryId }
    }

    if (query.channelId) {
      where.channelId = query.channelId
    }

    if (query.hideWatched) {
      where.watchedAt = null
    }

    if (query.hideShorts) {
      where.isShort = false
    }

    if (query.hideLive) {
      where.isLive = false
    }

    const [likesPlaylist, [videos, total]] = await Promise.all([
      this.prisma.playlist.findUnique({ where: { slug: LIKES_SLUG } }),
      Promise.all([
        this.prisma.video.findMany({
          where,
          orderBy: { publishedAt: 'desc' },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          include: { channel: { select: { name: true, rssUrl: true, avatarUrl: true } }, playlistItems: false },
        }),
        this.prisma.video.count({ where }),
      ]),
    ])
    const likesPlaylistId = likesPlaylist?.id ?? null
    const likedVideoIds = likesPlaylistId
      ? new Set(
          (
            await this.prisma.playlistItem.findMany({
              where: { playlistId: likesPlaylistId, videoId: { in: videos.map((v) => v.id) } },
              select: { videoId: true },
            })
          ).map((item) => item.videoId),
        )
      : new Set<number>()

    return {
      videos: videos.map((v) => videoToDto(v, likedVideoIds.has(v.id))),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.ceil(total / query.limit),
    }
  }

  async hide(id: number, isHidden: boolean): Promise<Video> {
    const video = await this.prisma.video.findUnique({ where: { id } })
    if (!video) {
      throw new NotFoundException({ code: ErrorCode.VIDEO_NOT_FOUND })
    }

    const updated = await this.prisma.video.update({
      where: { id },
      data: { isHidden },
      include: { channel: { select: { name: true, rssUrl: true, avatarUrl: true } } },
    })

    return videoToDto(updated, false)
  }

  async updatePosition(id: number, dto: SavePositionDto): Promise<void> {
    await this.prisma.video.updateMany({ where: { id }, data: { savedPosition: dto.position } })
  }

  async likeVideo(id: number): Promise<void> {
    const video = await this.prisma.video.findUnique({ where: { id } })
    if (!video) {
      throw new NotFoundException({ code: ErrorCode.VIDEO_NOT_FOUND })
    }

    const likesPlaylist = await this.prisma.playlist.findUnique({ where: { slug: LIKES_SLUG } })
    if (!likesPlaylist) {
      throw new NotFoundException({ code: ErrorCode.PLAYLIST_NOT_FOUND })
    }

    const existing = await this.prisma.playlistItem.findUnique({
      where: { playlistId_videoId: { playlistId: likesPlaylist.id, videoId: id } },
    })
    if (existing) {
      throw new ConflictException({ code: ErrorCode.PLAYLIST_DUPLICATE_VIDEO })
    }

    const maxPosition = await this.prisma.playlistItem.aggregate({
      where: { playlistId: likesPlaylist.id },
      _max: { position: true },
    })
    const nextPosition = (maxPosition._max.position ?? -1) + 1

    await this.prisma.playlistItem.create({
      data: { playlistId: likesPlaylist.id, videoId: id, position: nextPosition },
    })
  }

  async unlikeVideo(id: number): Promise<void> {
    const video = await this.prisma.video.findUnique({ where: { id } })
    if (!video) {
      throw new NotFoundException({ code: ErrorCode.VIDEO_NOT_FOUND })
    }

    const likesPlaylist = await this.prisma.playlist.findUnique({ where: { slug: LIKES_SLUG } })
    if (!likesPlaylist) {
      throw new NotFoundException({ code: ErrorCode.PLAYLIST_NOT_FOUND })
    }

    const item = await this.prisma.playlistItem.findUnique({
      where: { playlistId_videoId: { playlistId: likesPlaylist.id, videoId: id } },
    })
    if (!item) {
      throw new NotFoundException({ code: ErrorCode.PLAYLIST_VIDEO_NOT_FOUND })
    }

    await this.prisma.playlistItem.delete({ where: { id: item.id } })
  }
}
