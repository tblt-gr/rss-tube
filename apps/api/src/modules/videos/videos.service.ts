import { Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import type { VideoListQuery, VideoListResponse, Video, SavePositionDto } from '@shared/schemas/video.schema.js'
import type { Marker, CreateMarkerDto } from '@shared/schemas/marker.schema.js'
import { PrismaService } from '../../database/prisma.service.js'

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

    const [videos, total] = await Promise.all([
      this.prisma.video.findMany({
        where,
        orderBy: { publishedAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: { channel: { select: { name: true, rssUrl: true, avatarUrl: true } } },
      }),
      this.prisma.video.count({ where }),
    ])

    return {
      videos: videos.map((v) => this.toDto(v)),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.ceil(total / query.limit),
    }
  }

  async hide(id: number, isHidden: boolean): Promise<Video> {
    const video = await this.prisma.video.findUnique({ where: { id } })
    if (!video) {
      throw new NotFoundException(`Video with id ${id} not found`)
    }

    const updated = await this.prisma.video.update({
      where: { id },
      data: { isHidden },
      include: { channel: { select: { name: true, rssUrl: true, avatarUrl: true } } },
    })

    return this.toDto(updated)
  }

  private toDto(
    video: {
      id: number
      youtubeId: string
      channelId: number | null
      channelName: string
      channelAvatarUrl: string | null
      channelYoutubeUrl: string | null
      title: string
      description: string | null
      thumbnailUrl: string | null
      publishedAt: Date
      duration: number | null
      viewCount: number | null
      isHidden: boolean
      isShort: boolean
      isLive: boolean
      watchedAt: Date | null
      savedPosition: number | null
      createdAt: Date
      channel: { name: string; rssUrl: string; avatarUrl: string | null } | null
    },
  ): Video {
    return {
      id: video.id,
      youtubeId: video.youtubeId,
      channelId: video.channelId,
      channelName: video.channel?.name ?? video.channelName,
      channelYoutubeUrl: this.extractChannelUrl(video.channel?.rssUrl ?? '') ?? video.channelYoutubeUrl,
      channelAvatarUrl: video.channel?.avatarUrl ?? video.channelAvatarUrl,
      title: video.title,
      description: video.description,
      thumbnailUrl: video.thumbnailUrl,
      publishedAt: video.publishedAt.toISOString(),
      duration: video.duration,
      viewCount: video.viewCount,
      isHidden: video.isHidden,
      isShort: video.isShort,
      isLive: video.isLive,
      watchedAt: video.watchedAt?.toISOString() ?? null,
      savedPosition: video.savedPosition,
      createdAt: video.createdAt.toISOString(),
    }
  }

  async updatePosition(id: number, dto: SavePositionDto): Promise<void> {
    await this.prisma.video.updateMany({ where: { id }, data: { savedPosition: dto.position } })
  }

  async findMarkers(videoId: number): Promise<Marker[]> {
    const video = await this.prisma.video.findUnique({ where: { id: videoId } })
    if (!video) {
      throw new NotFoundException(`Video with id ${videoId} not found`)
    }
    const markers = await this.prisma.marker.findMany({
      where: { videoId },
      orderBy: { position: 'asc' },
    })
    return markers.map((m) => this.markerToDto(m))
  }

  async createMarker(videoId: number, dto: CreateMarkerDto): Promise<Marker> {
    const video = await this.prisma.video.findUnique({ where: { id: videoId } })
    if (!video) {
      throw new NotFoundException(`Video with id ${videoId} not found`)
    }
    const created = await this.prisma.marker.create({
      data: { videoId, position: dto.position, note: dto.note ?? null },
    })
    return this.markerToDto(created)
  }

  async deleteMarker(videoId: number, markerId: number): Promise<void> {
    const marker = await this.prisma.marker.findFirst({ where: { id: markerId, videoId } })
    if (!marker) {
      throw new NotFoundException(`Marker with id ${markerId} not found for video ${videoId}`)
    }
    await this.prisma.marker.delete({ where: { id: markerId } })
  }

  private markerToDto(marker: {
    id: number
    videoId: number
    position: number
    note: string | null
    createdAt: Date
  }): Marker {
    return {
      id: marker.id,
      videoId: marker.videoId,
      position: marker.position,
      note: marker.note,
      createdAt: marker.createdAt.toISOString(),
    }
  }

  private extractChannelUrl(rssUrl: string): string | null {
    try {
      const url = new URL(rssUrl)
      const channelId = url.searchParams.get('channel_id')
      return channelId ? `https://www.youtube.com/channel/${channelId}` : null
    } catch {
      return null
    }
  }
}
