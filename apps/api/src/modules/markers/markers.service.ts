import { Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import type {
  CreateMarkerDto,
  Marker,
  MarkerListQuery,
  MarkerListResponse,
  UpdateMarkerDto,
} from '@shared/schemas/marker.schema'
import { ErrorCode } from '@shared/errors'
import { DEFAULT_PAGE_LIMIT, LIKES_SLUG } from '@shared/constants'
import { PrismaService } from '../../database/prisma.service.js'
import { videoToDto } from '../videos/video.mapper.js'

@Injectable()
export class MarkersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllMarkersWithVideos(
    query: MarkerListQuery = { page: 1, limit: DEFAULT_PAGE_LIMIT, sortBy: 'recent' },
  ): Promise<MarkerListResponse> {
    const where: Prisma.MarkerWhereInput | undefined = query.q
      ? { note: { contains: query.q, mode: 'insensitive' } }
      : undefined
    const [markers, total, likesPlaylist] = await Promise.all([
      this.prisma.marker.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy:
          query.sortBy === 'video-az'
            ? { video: { title: 'asc' } }
            : query.sortBy === 'marker-az'
              ? { note: 'asc' }
              : { createdAt: 'desc' },
        include: { video: { include: { channel: true } } },
      }),
      this.prisma.marker.count({ where }),
      this.prisma.playlist.findUnique({ where: { slug: LIKES_SLUG } }),
    ])

    const videoIds = markers.map((m) => m.video.id)
    const likedVideoIds = new Set(
      likesPlaylist && videoIds.length > 0
        ? (
            await this.prisma.playlistItem.findMany({
              where: { playlistId: likesPlaylist.id, videoId: { in: videoIds } },
              select: { videoId: true },
            })
          ).map((pv) => pv.videoId)
        : [],
    )

    return {
      markers: markers.map((m) => ({
        ...this.markerToDto(m),
        video: videoToDto(
          {
            ...m.video,
            channel: m.video.channel
              ? {
                  name: m.video.channel.name,
                  youtubeId: m.video.channel.youtubeId,
                  avatarUrl: m.video.channel.avatarUrl,
                }
              : null,
          },
          likedVideoIds.has(m.video.id),
        ),
      })),
      page: query.page,
      totalPages: Math.ceil(total / query.limit),
      total,
    }
  }

  async findMarkers(videoId: number): Promise<Marker[]> {
    const video = await this.prisma.video.findUnique({
      where: { id: videoId },
      select: { id: true },
    })
    if (!video) {
      throw new NotFoundException({ code: ErrorCode.VIDEO_NOT_FOUND })
    }
    const markers = await this.prisma.marker.findMany({
      where: { videoId },
      orderBy: { createdAt: 'desc' },
    })
    return markers.map((m) => this.markerToDto(m))
  }

  async createMarker(videoId: number, dto: CreateMarkerDto): Promise<Marker> {
    const video = await this.prisma.video.findUnique({
      where: { id: videoId },
      select: { id: true },
    })
    if (!video) {
      throw new NotFoundException({ code: ErrorCode.VIDEO_NOT_FOUND })
    }
    const created = await this.prisma.marker.create({
      data: { videoId, position: dto.position, note: dto.note ?? null },
    })
    return this.markerToDto(created)
  }

  async deleteMarker(videoId: number, markerId: number): Promise<void> {
    const marker = await this.prisma.marker.findFirst({ where: { id: markerId, videoId } })
    if (!marker) {
      throw new NotFoundException({ code: ErrorCode.MARKER_NOT_FOUND })
    }
    await this.prisma.marker.delete({ where: { id: markerId } })
  }

  async updateMarker(videoId: number, markerId: number, dto: UpdateMarkerDto): Promise<Marker> {
    const marker = await this.prisma.marker.findFirst({ where: { id: markerId, videoId } })
    if (!marker) {
      throw new NotFoundException({ code: ErrorCode.MARKER_NOT_FOUND })
    }
    const updated = await this.prisma.marker.update({
      where: { id: markerId },
      data: { ...(dto.note !== undefined ? { note: dto.note } : {}) },
    })
    return this.markerToDto(updated)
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
}
