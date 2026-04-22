import { Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import type { VideoListQuery, VideoListResponse, Video, SavePositionDto } from '@shared/schemas/video.schema'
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
      videos: videos.map((v) => videoToDto(v)),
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

    return videoToDto(updated)
  }

  async updatePosition(id: number, dto: SavePositionDto): Promise<void> {
    await this.prisma.video.updateMany({ where: { id }, data: { savedPosition: dto.position } })
  }
}
