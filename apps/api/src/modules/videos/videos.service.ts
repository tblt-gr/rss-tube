import { BadRequestException, Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import type {
  Video,
  VideoCountQuery,
  VideoCountResponse,
  VideoListQuery,
  VideoListResponse,
} from '@shared/schemas/video.schema'
import { EPHEMERAL_VIDEO_ID } from '@shared/constants'
import { ErrorCode } from '@shared/errors'
import { buildPrefixTsQuery } from '@common/search/ts-query'
import { PrismaService } from '@database/prisma.service'
import { PlaylistsService } from '@modules/playlists/playlists.service'
import { YoutubeMetadataService } from '@modules/youtube/youtube-metadata.service'
import { rawRowToDto, videoToDto } from '@modules/videos/video.mapper'
import { CHANNEL_SUMMARY_SELECT, VIDEO_ROW_COLUMNS } from '@modules/videos/video.select'
import { findExistingVideoDto } from '@modules/videos/video-lookup'
import { YOUTUBE_ID_REGEX } from '@shared/youtube-id'
import type { RawSuggestionRow } from '@modules/videos/video-row.types'

type RawVideoRow = RawSuggestionRow & { rank: number }

@Injectable()
export class VideosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly playlists: PlaylistsService,
    private readonly youtubeMetadata: YoutubeMetadataService,
  ) {}

  async getExternalVideoMetadata(youtubeId: string): Promise<Video> {
    if (!YOUTUBE_ID_REGEX.test(youtubeId)) {
      throw new BadRequestException({ code: ErrorCode.VIDEO_INVALID_YOUTUBE_ID })
    }

    const existing = await findExistingVideoDto(this.prisma, this.playlists, youtubeId)
    if (existing) return existing

    const metadata = await this.youtubeMetadata.fetchVideoMetadata(youtubeId)

    const dto = videoToDto({
      id: EPHEMERAL_VIDEO_ID,
      youtubeId,
      channelId: null,
      channelName: metadata.authorName,
      channelYoutubeId: metadata.channelYoutubeId || null,
      channelAvatarUrl: metadata.channelAvatarUrl,
      title: metadata.title,
      description: metadata.description,
      publishedAt: metadata.publishedAt,
      duration: null,
      viewCount: null,
      isHidden: false,
      isShort: false,
      isLive: false,
      watchedAt: null,
      savedPosition: null,
      createdAt: new Date(),
      channel: null,
    })

    return { ...dto, isEphemeral: true }
  }

  private async searchVideos(query: VideoListQuery): Promise<VideoListResponse> {
    const q = query.q!
    const tsQuery = buildPrefixTsQuery(q)
    if (tsQuery === '') {
      return {
        videos: [],
        total: 0,
        page: query.page,
        limit: query.limit,
        totalPages: 0,
      }
    }

    const limit = query.limit
    const offset = (query.page - 1) * query.limit
    const direction = query.order === 'asc' ? Prisma.sql`ASC` : Prisma.sql`DESC`
    const orderBy =
      query.sort === 'createdAt'
        ? Prisma.sql`v.created_at ${direction}`
        : query.sort === 'viewCount'
          ? Prisma.sql`v.view_count ${direction} NULLS LAST`
          : query.sort === 'publishedAt'
            ? Prisma.sql`v.published_at ${direction}`
            : Prisma.sql`rank DESC`

    const where = searchWhere(query, tsQuery)

    const [rows, total] = await Promise.all([
      this.prisma.$queryRaw<RawVideoRow[]>(
        Prisma.sql`
          SELECT ${VIDEO_ROW_COLUMNS},
                 ts_rank(v.search_vector, to_tsquery('simple', ${tsQuery})) AS rank
          FROM videos v
          LEFT JOIN channels c ON c.id = v.channel_id
          ${where}
          ORDER BY ${orderBy}
          LIMIT ${limit} OFFSET ${offset}
        `,
      ),
      this.countSearchMatches(where),
    ])

    const likedVideoIds = await this.playlists.resolveLikedVideoIds(rows.map((r) => r.id))
    const videos = rows.map((row) =>
      presentWatchedAsHidden(rawRowToDto(row, likedVideoIds.has(row.id)), query),
    )

    return {
      videos,
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.ceil(total / query.limit),
    }
  }

  async count(query: VideoCountQuery): Promise<VideoCountResponse> {
    if (!query.q) {
      const where = { ...listWhere(query), channelId: { not: null } }
      return { total: await this.prisma.video.count({ where }) }
    }

    const tsQuery = buildPrefixTsQuery(query.q)
    if (tsQuery === '') return { total: 0 }
    return { total: await this.countSearchMatches(searchWhere(query, tsQuery)) }
  }

  private async countSearchMatches(where: Prisma.Sql): Promise<number> {
    const rows = await this.prisma.$queryRaw<[{ count: bigint }]>(
      Prisma.sql`
        SELECT count(*) AS count
        FROM videos v
        LEFT JOIN channels c ON c.id = v.channel_id
        ${where}
      `,
    )
    return Number(rows[0].count)
  }

  async findAll(query: VideoListQuery): Promise<VideoListResponse> {
    if (query.q) return this.searchVideos(query)
    const where = listWhere(query)

    const [videos, total] = await Promise.all([
      this.prisma.video.findMany({
        where,
        orderBy:
          query.sort === 'viewCount'
            ? { viewCount: { sort: query.order ?? 'desc', nulls: 'last' } }
            : { [query.sort ?? 'publishedAt']: query.order ?? 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: {
          channel: { select: CHANNEL_SUMMARY_SELECT },
          playlistItems: false,
        },
      }),
      this.prisma.video.count({ where }),
    ])
    const likedVideoIds = await this.playlists.resolveLikedVideoIds(videos.map((v) => v.id))

    return {
      videos: videos.map((v) =>
        presentWatchedAsHidden(videoToDto(v, likedVideoIds.has(v.id)), query),
      ),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.ceil(total / query.limit),
    }
  }
}

type FeedFilters = Omit<VideoListQuery, 'page' | 'limit'>

function searchWhere(query: FeedFilters, tsQuery: string): Prisma.Sql {
  const categoryId = query.categoryId ?? null
  const channelId = query.channelId ?? null
  const includeHidden = query.includeHidden ?? false
  const includeMuted = query.includeMuted ?? false
  const excludeWatched = shouldExcludeWatched(query)
  const hideShorts = query.hideShorts ?? false
  const hideLive = query.hideLive ?? false

  return Prisma.sql`
    WHERE (${includeHidden}::boolean IS TRUE OR v.is_hidden = false)
      AND (${includeMuted}::boolean IS TRUE OR c.id IS NULL OR c.muted = false)
      AND (${categoryId}::int IS NULL OR EXISTS (SELECT 1 FROM channel_categories cc WHERE cc.channel_id = c.id AND cc.category_id = ${categoryId}))
      AND (${channelId}::int IS NULL OR v.channel_id = ${channelId})
      AND (${excludeWatched}::boolean IS FALSE OR v.watched_at IS NULL)
      AND (${hideShorts}::boolean IS FALSE OR v.is_short = false)
      AND (${hideLive}::boolean IS FALSE OR v.is_live = false)
      AND v.channel_id IS NOT NULL
      AND v.search_vector @@ to_tsquery('simple', ${tsQuery})
  `
}

function listWhere(query: FeedFilters): Prisma.VideoWhereInput {
  const where: Prisma.VideoWhereInput = {}

  if (!query.includeMuted) {
    where.OR = [{ channelId: null }, { channel: { muted: false } }]
  }

  if (!query.includeHidden) {
    where.isHidden = false
  }

  if (query.categoryId) {
    where.channel = query.includeMuted
      ? { categories: { some: { categoryId: query.categoryId } } }
      : { categories: { some: { categoryId: query.categoryId } }, muted: false }
  }

  if (query.channelId) {
    where.channelId = query.channelId
  }

  if (shouldExcludeWatched(query)) {
    where.watchedAt = null
  }

  if (query.hideShorts) {
    where.isShort = false
  }

  if (query.hideLive) {
    where.isLive = false
  }

  return where
}

function shouldExcludeWatched(query: FeedFilters): boolean {
  return Boolean(query.excludeWatched || (query.hideWatched && !query.includeHidden))
}

function presentWatchedAsHidden(video: Video, query: VideoListQuery): Video {
  if (!query.hideWatched || !query.includeHidden || video.watchedAt == null) return video
  return { ...video, isHidden: true }
}
