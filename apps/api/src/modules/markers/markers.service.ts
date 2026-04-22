import { Injectable, NotFoundException } from '@nestjs/common'
import type { Marker, CreateMarkerDto } from '@shared/schemas/marker.schema'
import { ErrorCode } from '@shared/errors'
import { PrismaService } from '../../database/prisma.service.js'

@Injectable()
export class MarkersService {
  constructor(private readonly prisma: PrismaService) {}

  async findMarkers(videoId: number): Promise<Marker[]> {
    const video = await this.prisma.video.findUnique({ where: { id: videoId }, select: { id: true } })
    if (!video) {
      throw new NotFoundException({ code: ErrorCode.VIDEO_NOT_FOUND })
    }
    const markers = await this.prisma.marker.findMany({
      where: { videoId },
      orderBy: { position: 'asc' },
    })
    return markers.map((m) => this.markerToDto(m))
  }

  async createMarker(videoId: number, dto: CreateMarkerDto): Promise<Marker> {
    const video = await this.prisma.video.findUnique({ where: { id: videoId }, select: { id: true } })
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
