import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import type {
  SavePositionDto,
  Video,
  VideoListQuery,
  VideoListResponse,
  VideoSuggestionsResponse,
} from '@shared/schemas/video.schema'
import { LIKES_SLUG } from '@shared/constants'
import { ErrorCode } from '@shared/errors'
import { PrismaService } from '../../database/prisma.service.js'
import { DEFAULT_USER_ID } from '../../common/default-user.js'
import { videoToDto } from './video.mapper.js'

type RawVideoRow = {
  id: number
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
  rank: number
}

type RawSuggestionRow = Omit<RawVideoRow, 'rank'> & { weight: number }

@Injectable()
export class VideosService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveLikedVideoIds(videoIds: number[]): Promise<Set<number>> {
    if (videoIds.length === 0) return new Set()
    const likesPlaylist = await this.prisma.playlist.findUnique({
      where: { userId_slug: { userId: DEFAULT_USER_ID, slug: LIKES_SLUG } },
    })
    if (!likesPlaylist) return new Set()
    const items = await this.prisma.playlistItem.findMany({
      where: { playlistId: likesPlaylist.id, videoId: { in: videoIds } },
      select: { videoId: true },
    })
    return new Set(items.map((item) => item.videoId))
  }

  private mapRawRow(row: Omit<RawVideoRow, 'rank'>, likedVideoIds: Set<number>): Video {
    return videoToDto(
      {
        id: row.id,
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
        progress: [
          {
            userId: DEFAULT_USER_ID,
            position: row.saved_position,
            isHidden: row.is_hidden,
            watchedAt: row.watched_at,
          },
        ],
      },
      likedVideoIds.has(row.id),
    )
  }

  private buildPrefixTsQuery(q: string): string {
    const words = q
      .trim()
      .split(/\s+/)
      .map((w) => w.replace(/[^a-zA-Z0-9À-ɏ_-]/g, '').trim())
      .filter((w) => w.length > 0)
    return words.map((w, i) => (i === words.length - 1 ? `${w}:*` : w)).join(' & ')
  }

  private async searchVideos(query: VideoListQuery): Promise<VideoListResponse> {
    const q = query.q!
    const tsQuery = this.buildPrefixTsQuery(q)
    if (tsQuery === '') {
      return {
        videos: [],
        total: 0,
        page: query.page,
        limit: query.limit,
        totalPages: 0,
      }
    }

    const categoryId = query.categoryId ?? null
    const channelId = query.channelId ?? null
    const includeHidden = query.includeHidden ?? false
    const includeMuted = query.includeMuted ?? false
    const hideWatched = query.hideWatched ?? false
    const hideShorts = query.hideShorts ?? false
    const hideLive = query.hideLive ?? false
    const limit = query.limit
    const offset = (query.page - 1) * query.limit
    const orderBy =
      query.sort === 'createdAt'
        ? Prisma.sql`v.created_at DESC`
        : query.sort === 'publishedAt'
          ? Prisma.sql`v.published_at DESC`
          : Prisma.sql`rank DESC`

    const where = Prisma.sql`
      WHERE (${includeHidden}::boolean IS TRUE OR COALESCE(vp.is_hidden, false) = false)
        AND (${includeMuted}::boolean IS TRUE OR c.id IS NULL OR c.muted = false)
        AND (${categoryId}::int IS NULL OR c.category_id = ${categoryId})
        AND (${channelId}::int IS NULL OR v.channel_id = ${channelId})
        AND (${hideWatched}::boolean IS FALSE OR vp.watched_at IS NULL)
        AND (${hideShorts}::boolean IS FALSE OR v.is_short = false)
        AND (${hideLive}::boolean IS FALSE OR v.is_live = false)
        AND v.search_vector @@ to_tsquery('simple', ${tsQuery})
    `

    const [rows, countRows] = await Promise.all([
      this.prisma.$queryRaw<RawVideoRow[]>(
        Prisma.sql`
          SELECT v.id, v.youtube_id, v.channel_id, v.channel_name, v.channel_avatar_url,
                 COALESCE(c.youtube_id, v.channel_youtube_id) AS channel_youtube_id,
                 v.title, v.description, v.published_at, v.duration, v.view_count,
                 COALESCE(vp.is_hidden, false) AS is_hidden, v.is_short,
                 v.is_live, vp.watched_at, vp.position AS saved_position, v.created_at,
                 ts_rank(v.search_vector, to_tsquery('simple', ${tsQuery})) AS rank
          FROM videos v
          LEFT JOIN channels c ON c.id = v.channel_id AND c.user_id = ${DEFAULT_USER_ID}
          LEFT JOIN video_progress vp ON vp.video_id = v.id AND vp.user_id = ${DEFAULT_USER_ID}
          ${where}
          ORDER BY ${orderBy}
          LIMIT ${limit} OFFSET ${offset}
        `,
      ),
      this.prisma.$queryRaw<[{ count: bigint }]>(
        Prisma.sql`
          SELECT count(*) AS count
          FROM videos v
          LEFT JOIN channels c ON c.id = v.channel_id
          LEFT JOIN video_progress vp ON vp.video_id = v.id AND vp.user_id = ${DEFAULT_USER_ID}
          ${where}
        `,
      ),
    ])

    const total = Number(countRows[0].count)

    const likedVideoIds = await this.resolveLikedVideoIds(rows.map((r) => r.id))
    const videos = rows.map((row) => this.mapRawRow(row, likedVideoIds))

    return {
      videos,
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.ceil(total / query.limit),
    }
  }

  async findAll(query: VideoListQuery): Promise<VideoListResponse> {
    if (query.q) return this.searchVideos(query)
    const where: Prisma.VideoWhereInput = { AND: [] }
    const andClauses = where.AND as Prisma.VideoWhereInput[]

    if (!query.includeMuted) {
      where.OR = [{ channelId: null }, { channel: { muted: false } }]
    }

    if (!query.includeHidden) {
      andClauses.push({ progress: { none: { userId: DEFAULT_USER_ID, isHidden: true } } })
    }

    if (query.categoryId) {
      where.channel = query.includeMuted
        ? { categoryId: query.categoryId }
        : { categoryId: query.categoryId, muted: false }
    }

    if (query.channelId) {
      where.channelId = query.channelId
    }

    if (query.hideWatched) {
      andClauses.push({
        progress: { none: { userId: DEFAULT_USER_ID, watchedAt: { not: null } } },
      })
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
        orderBy: { [query.sort ?? 'publishedAt']: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: {
          channel: { select: { name: true, youtubeId: true, avatarUrl: true } },
          progress: {
            where: { userId: DEFAULT_USER_ID },
            select: { userId: true, position: true, isHidden: true, watchedAt: true },
          },
          playlistItems: false,
        },
      }),
      this.prisma.video.count({ where }),
    ])
    const likedVideoIds = await this.resolveLikedVideoIds(videos.map((v) => v.id))

    return {
      videos: videos.map((v) => videoToDto(v, likedVideoIds.has(v.id))),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.ceil(total / query.limit),
    }
  }

  async hide(id: number, isHidden: boolean): Promise<Video> {
    const video = await this.prisma.video.findUnique({
      where: { id },
      include: {
        channel: { select: { name: true, youtubeId: true, avatarUrl: true } },
      },
    })
    if (!video) {
      throw new NotFoundException({ code: ErrorCode.VIDEO_NOT_FOUND })
    }

    const state = await this.prisma.videoProgress.upsert({
      where: { userId_videoId: { userId: DEFAULT_USER_ID, videoId: id } },
      create: { userId: DEFAULT_USER_ID, videoId: id, position: null, isHidden },
      update: { isHidden },
    })

    return videoToDto({ ...video, progress: [state] }, false)
  }

  async updatePosition(id: number, dto: SavePositionDto): Promise<void> {
    const isWatched = dto.duration != null && dto.position >= dto.duration - 10

    const existing = await this.prisma.video.findUnique({
      where: { id },
      select: {
        duration: true,
        progress: {
          where: { userId: DEFAULT_USER_ID },
          select: { watchedAt: true },
          take: 1,
        },
      },
    })
    if (!existing) throw new NotFoundException({ code: ErrorCode.VIDEO_NOT_FOUND })

    const existingWatchedAt = existing.progress?.[0]?.watchedAt ?? null
    const watchedAt = isWatched ? (existingWatchedAt ?? new Date()) : undefined

    try {
      await this.prisma.$transaction([
        this.prisma.videoProgress.upsert({
          where: { userId_videoId: { userId: DEFAULT_USER_ID, videoId: id } },
          create: {
            userId: DEFAULT_USER_ID,
            videoId: id,
            position: dto.position,
            duration: dto.duration,
            watchedAt: watchedAt ?? null,
          },
          update: {
            position: dto.position,
            ...(dto.duration != null ? { duration: dto.duration } : {}),
            ...(watchedAt != null ? { watchedAt } : {}),
          },
        }),
        this.prisma.video.update({
          where: { id },
          data: {
            ...(dto.duration != null ? { duration: dto.duration } : {}),
          },
        }),
      ])
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2003' || error.code === 'P2025')
      ) {
        throw new NotFoundException({ code: ErrorCode.VIDEO_NOT_FOUND })
      }
      throw error
    }
  }

  async likeVideo(id: number): Promise<void> {
    const video = await this.prisma.video.findUnique({ where: { id } })
    if (!video) {
      throw new NotFoundException({ code: ErrorCode.VIDEO_NOT_FOUND })
    }

    const likesPlaylist = await this.prisma.playlist.findUnique({
      where: { userId_slug: { userId: DEFAULT_USER_ID, slug: LIKES_SLUG } },
    })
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

    const likesPlaylist = await this.prisma.playlist.findUnique({
      where: { userId_slug: { userId: DEFAULT_USER_ID, slug: LIKES_SLUG } },
    })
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

  async findSuggestions(videoId: number): Promise<VideoSuggestionsResponse> {
    const source = await this.prisma.video.findUnique({
      where: { id: videoId },
      include: { channel: { select: { id: true, categoryId: true } } },
    })
    if (!source) throw new NotFoundException({ code: ErrorCode.VIDEO_NOT_FOUND })

    const sourceChannelId = source.channel?.id ?? null
    const sourceCategoryId = source.channel?.categoryId ?? null

    const rows = await this.prisma.$queryRaw<RawSuggestionRow[]>(
      Prisma.sql`
        SELECT
          v.id, v.youtube_id, v.channel_id, v.channel_name, v.channel_avatar_url,
          COALESCE(c.youtube_id, v.channel_youtube_id) AS channel_youtube_id,
          v.title, v.description,
                 v.published_at, v.duration, v.view_count,
                 COALESCE(vp.is_hidden, false) AS is_hidden, v.is_short,
                 v.is_live, vp.watched_at, vp.position AS saved_position, v.created_at,
          CASE
            WHEN ${sourceChannelId}::int IS NOT NULL AND v.channel_id = ${sourceChannelId}::int THEN 3
            WHEN ${sourceCategoryId}::int IS NOT NULL AND c.category_id = ${sourceCategoryId}::int THEN 2
            ELSE 1
          END AS weight
        FROM videos v
          LEFT JOIN channels c ON c.id = v.channel_id AND c.user_id = ${DEFAULT_USER_ID}
          LEFT JOIN video_progress vp ON vp.video_id = v.id AND vp.user_id = ${DEFAULT_USER_ID}
        WHERE
          v.id != ${videoId}
          AND COALESCE(vp.is_hidden, false) = false
          AND (c.id IS NULL OR c.muted = false)
        ORDER BY weight DESC, v.published_at DESC
        LIMIT 20
      `,
    )

    const likedVideoIds = await this.resolveLikedVideoIds(rows.map((r) => r.id))
    const videos = rows.map((row) => this.mapRawRow(row, likedVideoIds))

    return { videos }
  }
}
