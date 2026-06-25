import { Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import type {
  CloseSessionDto,
  HeartbeatSessionDto,
  HistoryItem,
  HistoryListQuery,
  HistoryListResponse,
  OpenSessionDto,
  OpenSessionResponse,
} from '@shared/schemas/watch-session.schema'
import { ErrorCode } from '@shared/errors'
import { LIKES_SLUG } from '@shared/constants'
import { PrismaService } from '../../database/prisma.service.js'
import { videoToDto } from '../videos/video.mapper.js'

type RawHistoryRow = {
  video_id: number
  youtube_id: string
  channel_id: number | null
  channel_name: string
  channel_avatar_url: string | null
  channel_youtube_id: string | null
  title: string
  description: string | null
  published_at: Date
  duration: number | null
  view_count: number | null
  is_hidden: boolean
  is_short: boolean
  is_live: boolean
  watched_at: Date | null
  saved_position: number | null
  created_at: Date
  last_watched_at: Date
  watch_count: bigint
  last_session_id: number
}

@Injectable()
export class HistoryService {
  constructor(private readonly prisma: PrismaService) {}

  async openSession(dto: OpenSessionDto): Promise<OpenSessionResponse> {
    const session = await this.prisma.watchSession.create({
      data: { videoId: dto.videoId },
    })
    return {
      id: session.id,
      videoId: session.videoId,
      startedAt: session.startedAt.toISOString(),
    }
  }

  async heartbeat(sessionId: number, dto: HeartbeatSessionDto): Promise<void> {
    const session = await this.prisma.watchSession.findUnique({ where: { id: sessionId } })
    if (!session) {
      throw new NotFoundException({ code: ErrorCode.WATCH_SESSION_NOT_FOUND })
    }
    await this.prisma.watchSession.update({
      where: { id: sessionId },
      data: {
        lastHeartbeatAt: new Date(),
        maxPosition: Math.max(session.maxPosition, dto.position),
        watchedDuration: dto.watchedDuration,
      },
    })
  }

  async closeSession(sessionId: number, dto: CloseSessionDto): Promise<void> {
    const session = await this.prisma.watchSession.findUnique({ where: { id: sessionId } })
    if (!session) {
      throw new NotFoundException({ code: ErrorCode.WATCH_SESSION_NOT_FOUND })
    }

    const isCompleted =
      dto.videoDuration != null
        ? dto.watchedDuration / dto.videoDuration >= 0.8
        : dto.watchedDuration >= 30

    await this.prisma.watchSession.update({
      where: { id: sessionId },
      data: {
        endedAt: new Date(),
        maxPosition: Math.max(session.maxPosition, dto.position),
        watchedDuration: dto.watchedDuration,
        completionState: isCompleted ? 'COMPLETED' : 'INTERRUPTED',
      },
    })
  }

  async findHistory(query: HistoryListQuery): Promise<HistoryListResponse> {
    const page = query.page
    const limit = query.limit
    const offset = (page - 1) * limit

    const cutoff = this.getPeriodCutoff(query.period)
    const searchTerm = query.q ? `%${query.q}%` : null

    const havingClause =
      cutoff != null ? Prisma.sql`HAVING MAX(ws.started_at) >= ${cutoff}` : Prisma.sql`HAVING TRUE`

    const searchClause =
      searchTerm != null
        ? Prisma.sql`AND (v.title ILIKE ${searchTerm} OR v.channel_name ILIKE ${searchTerm})`
        : Prisma.sql``

    const [rows, countRows] = await Promise.all([
      this.prisma.$queryRaw<RawHistoryRow[]>(
        Prisma.sql`
          SELECT
            v.id AS video_id,
            v.youtube_id,
            v.channel_id,
            v.channel_name,
            v.channel_avatar_url,
            COALESCE(c.youtube_id, v.channel_youtube_id) AS channel_youtube_id,
            v.title,
            v.description,
            v.published_at,
            v.duration,
            v.view_count,
            v.is_hidden,
            v.is_short,
            v.is_live,
            v.watched_at,
            v.saved_position,
            v.created_at,
            MAX(ws.started_at) AS last_watched_at,
            COUNT(ws.id) AS watch_count,
            MAX(ws.id) AS last_session_id
          FROM watch_sessions ws
          INNER JOIN videos v ON v.id = ws.video_id
          LEFT JOIN channels c ON c.id = v.channel_id
          WHERE TRUE
          ${searchClause}
          GROUP BY v.id, c.youtube_id
          ${havingClause}
          ORDER BY last_watched_at DESC
          LIMIT ${limit} OFFSET ${offset}
        `,
      ),
      this.prisma.$queryRaw<[{ count: bigint }]>(
        Prisma.sql`
          SELECT COUNT(*) AS count
          FROM (
            SELECT v.id
            FROM watch_sessions ws
            INNER JOIN videos v ON v.id = ws.video_id
            LEFT JOIN channels c ON c.id = v.channel_id
            WHERE TRUE
            ${searchClause}
            GROUP BY v.id
            ${havingClause}
          ) sub
        `,
      ),
    ])

    const total = Number(countRows[0].count)

    const videoIds = rows.map((r) => r.video_id)
    const likedVideoIds = await this.resolveLikedVideoIds(videoIds)

    const items: HistoryItem[] = rows.map((row) => ({
      video: videoToDto(
        {
          id: row.video_id,
          youtubeId: row.youtube_id,
          channelId: row.channel_id,
          channelName: row.channel_name,
          channelYoutubeId: row.channel_youtube_id,
          channelAvatarUrl: row.channel_avatar_url,
          title: row.title,
          description: row.description,
          publishedAt: row.published_at,
          duration: row.duration,
          viewCount: row.view_count,
          isHidden: row.is_hidden,
          isShort: row.is_short,
          isLive: row.is_live,
          watchedAt: row.watched_at,
          savedPosition: row.saved_position,
          createdAt: row.created_at,
          channel:
            row.channel_youtube_id != null && row.channel_youtube_id !== ''
              ? {
                  name: row.channel_name,
                  youtubeId: row.channel_youtube_id,
                  avatarUrl: row.channel_avatar_url,
                }
              : null,
        },
        likedVideoIds.has(row.video_id),
      ),
      lastWatchedAt: row.last_watched_at.toISOString(),
      watchCount: Number(row.watch_count),
      lastSessionId: row.last_session_id,
    }))

    return {
      items,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    }
  }

  async removeSession(sessionId: number): Promise<void> {
    const session = await this.prisma.watchSession.findUnique({ where: { id: sessionId } })
    if (!session) {
      throw new NotFoundException({ code: ErrorCode.WATCH_SESSION_NOT_FOUND })
    }
    await this.prisma.watchSession.delete({ where: { id: sessionId } })
  }

  async removeVideoHistory(videoId: number): Promise<void> {
    await this.prisma.watchSession.deleteMany({ where: { videoId } })
  }

  async clearHistory(): Promise<void> {
    await this.prisma.watchSession.deleteMany({})
  }

  private getPeriodCutoff(period?: string): Date | null {
    if (!period || period === 'all') return null
    const now = new Date()
    if (period === 'today') {
      const cutoff = new Date(now)
      cutoff.setHours(0, 0, 0, 0)
      return cutoff
    }
    if (period === 'week') {
      const cutoff = new Date(now)
      cutoff.setDate(cutoff.getDate() - 7)
      return cutoff
    }
    if (period === 'month') {
      const cutoff = new Date(now)
      cutoff.setMonth(cutoff.getMonth() - 1)
      return cutoff
    }
    return null
  }

  private async resolveLikedVideoIds(videoIds: number[]): Promise<Set<number>> {
    if (videoIds.length === 0) return new Set()
    const likesPlaylist = await this.prisma.playlist.findUnique({ where: { slug: LIKES_SLUG } })
    if (!likesPlaylist) return new Set()
    const items = await this.prisma.playlistItem.findMany({
      where: { playlistId: likesPlaylist.id, videoId: { in: videoIds } },
      select: { videoId: true },
    })
    return new Set(items.map((item) => item.videoId))
  }
}
