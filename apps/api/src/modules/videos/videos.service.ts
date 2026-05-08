import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import type {
  VideoListQuery,
  VideoListResponse,
  Video,
  SavePositionDto,
  VideoSuggestionsResponse,
} from '@shared/schemas/video.schema'
import { LIKES_SLUG } from '@shared/constants'
import { ErrorCode } from '@shared/errors'
import { PrismaService } from '../../database/prisma.service.js'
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
  thumbnail_url: string | null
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

  private buildPrefixTsQuery(q: string): string {
    const words = q
      .trim()
      .split(/\s+/)
      .map((w) => w.replace(/[&|!():*<>]/g, '').trim())
      .filter((w) => w.length > 0)
    return words.map((w, i) => (i === words.length - 1 ? `${w}:*` : w)).join(' & ')
  }

  private async searchVideos(query: VideoListQuery): Promise<VideoListResponse> {
    const q = query.q!
    const tsQuery = this.buildPrefixTsQuery(q)
    const categoryId = query.categoryId ?? null
    const channelId = query.channelId ?? null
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
      WHERE v.is_hidden = false
        AND (c.id IS NULL OR c.muted = false)
        AND (${categoryId}::int IS NULL OR c.category_id = ${categoryId})
        AND (${channelId}::int IS NULL OR v.channel_id = ${channelId})
        AND (${hideWatched}::boolean IS FALSE OR v.watched_at IS NULL)
        AND (${hideShorts}::boolean IS FALSE OR v.is_short = false)
        AND (${hideLive}::boolean IS FALSE OR v.is_live = false)
        AND v.search_vector @@ to_tsquery('simple', ${tsQuery})
    `

    const [rows, countRows] = await Promise.all([
      this.prisma.$queryRaw<RawVideoRow[]>(
        Prisma.sql`
          SELECT v.id, v.youtube_id, v.channel_id, v.channel_name, v.channel_avatar_url,
                 c.youtube_id AS channel_youtube_id,
                 v.title, v.description, v.thumbnail_url,
                 v.published_at, v.duration, v.view_count, v.is_hidden, v.is_short,
                 v.is_live, v.watched_at, v.saved_position, v.created_at,
                 ts_rank(v.search_vector, to_tsquery('simple', ${tsQuery})) AS rank
          FROM videos v
          LEFT JOIN channels c ON c.id = v.channel_id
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
          ${where}
        `,
      ),
    ])

    const total = Number(countRows[0].count)

    const likesPlaylist = await this.prisma.playlist.findUnique({ where: { slug: LIKES_SLUG } })
    const likesPlaylistId = likesPlaylist?.id ?? null
    const likedVideoIds =
      likesPlaylistId && rows.length > 0
        ? new Set(
            (
              await this.prisma.playlistItem.findMany({
                where: { playlistId: likesPlaylistId, videoId: { in: rows.map((r) => r.id) } },
                select: { videoId: true },
              })
            ).map((item) => item.videoId),
          )
        : new Set<number>()

    const videos = rows.map((row) =>
      videoToDto(
        {
          id: row.id,
          youtubeId: row.youtube_id,
          channelId: row.channel_id,
          channelName: row.channel_name,
          channelAvatarUrl: row.channel_avatar_url,
          title: row.title,
          description: row.description,
          thumbnailUrl: row.thumbnail_url,
          publishedAt: row.published_at,
          duration: row.duration,
          viewCount: row.view_count,
          isHidden: row.is_hidden,
          isShort: row.is_short,
          isLive: row.is_live,
          watchedAt: row.watched_at,
          savedPosition: row.saved_position,
          createdAt: row.created_at,
          channel: row.channel_youtube_id != null && row.channel_youtube_id !== ''
            ? { name: row.channel_name, youtubeId: row.channel_youtube_id, avatarUrl: row.channel_avatar_url }
            : null,
        },
        likedVideoIds.has(row.id),
      ),
    )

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
    const where: Prisma.VideoWhereInput = {
      isHidden: false,
      channel: { muted: false },
    }

    if (query.categoryId) {
      where.channel = { ...(where.channel as object), categoryId: query.categoryId }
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
          orderBy: { [query.sort ?? 'publishedAt']: 'desc' },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          include: {
            channel: { select: { name: true, youtubeId: true, avatarUrl: true } },
            playlistItems: false,
          },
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
      include: { channel: { select: { name: true, youtubeId: true, avatarUrl: true } } },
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

  async findSuggestions(videoId: number): Promise<VideoSuggestionsResponse> {
    const source = await this.prisma.video.findUnique({
      where: { id: videoId },
      include: { channel: { select: { id: true, categoryId: true } } },
    })
    if (!source) throw new NotFoundException({ code: ErrorCode.VIDEO_NOT_FOUND })

    const sourceChannelId = source.channel?.id ?? null
    const sourceCategoryId = source.channel?.categoryId ?? null

    const [rows, likesPlaylist] = await Promise.all([
      this.prisma.$queryRaw<RawSuggestionRow[]>(
        Prisma.sql`
          SELECT
            v.id, v.youtube_id, v.channel_id, v.channel_name, v.channel_avatar_url,
            c.youtube_id AS channel_youtube_id,
            v.title, v.description, v.thumbnail_url,
            v.published_at, v.duration, v.view_count, v.is_hidden, v.is_short,
            v.is_live, v.watched_at, v.saved_position, v.created_at,
            CASE
              WHEN ${sourceChannelId}::int IS NOT NULL AND v.channel_id = ${sourceChannelId}::int THEN 3
              WHEN ${sourceCategoryId}::int IS NOT NULL AND c.category_id = ${sourceCategoryId}::int THEN 2
              ELSE 1
            END AS weight
          FROM videos v
          LEFT JOIN channels c ON c.id = v.channel_id
          WHERE
            v.id != ${videoId}
            AND v.is_hidden = false
            AND (c.id IS NULL OR c.muted = false)
          ORDER BY weight DESC, v.published_at DESC
          LIMIT 20
        `,
      ),
      this.prisma.playlist.findUnique({ where: { slug: LIKES_SLUG } }),
    ])

    const likesPlaylistId = likesPlaylist?.id ?? null
    const likedVideoIds =
      likesPlaylistId && rows.length > 0
        ? new Set(
            (
              await this.prisma.playlistItem.findMany({
                where: { playlistId: likesPlaylistId, videoId: { in: rows.map((r) => r.id) } },
                select: { videoId: true },
              })
            ).map((item) => item.videoId),
          )
        : new Set<number>()

    const videos = rows.map((row) =>
      videoToDto(
        {
          id: row.id,
          youtubeId: row.youtube_id,
          channelId: row.channel_id,
          channelName: row.channel_name,
          channelAvatarUrl: row.channel_avatar_url,
          title: row.title,
          description: row.description,
          thumbnailUrl: row.thumbnail_url,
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
        likedVideoIds.has(row.id),
      ),
    )

    return { videos }
  }
}
