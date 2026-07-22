import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Prisma } from '@prisma/client'
import pLimit from 'p-limit'
import type {
  SavePositionDto,
  Video,
  VideoListQuery,
  VideoListResponse,
  VideoSuggestionsQuery,
  VideoSuggestionsResponse,
} from '@shared/schemas/video.schema'
import { EPHEMERAL_VIDEO_ID, LIKES_SLUG } from '@shared/constants'
import { ErrorCode } from '@shared/errors'
import { buildPrefixTsQuery } from '@common/search/ts-query'
import { PrismaService } from '@database/prisma.service'
import { PlaylistsService } from '@modules/playlists/playlists.service'
import { YoutubeMetadataService } from '@modules/youtube/youtube-metadata.service'
import { EventsGateway } from '@websocket/events.gateway'
import { videoToDto } from '@modules/videos/video.mapper'
import { CHANNEL_SUMMARY_SELECT } from '@modules/videos/video.select'
import { describeHttpError } from '@lib/error-redaction'

const YOUTUBE_ID_REGEX = /^[\w-]{11}$/

const SUGGESTIONS_LIMIT = 20

const SUGGESTIONS_PRIORITY_HEAD = 5

const SUGGESTIONS_POOL = 40

const SUGGESTIONS_OTHER_CHANNEL_CAP = 2

const SUGGESTIONS_CHANNEL_TARGET = 10

const SUGGESTIONS_CATEGORY_QUOTA = 6

const SUGGESTIONS_OTHER_TARGET_WITH_CATEGORIES = 4

const SUGGESTIONS_DISPLAY_SALT = 0x7f4a1c3b

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function stableUniform(seed: number, id: number): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b)
  h = Math.imul(h ^ id ^ (h >>> 13), 0xc2b2ae35)
  h = (h ^ (h >>> 16)) >>> 0
  return (h + 0.5) / 4294967296
}

function orderBySeed<T extends { id: number }>(items: T[], seed: number): T[] {
  return [...items].sort((a, b) => stableUniform(seed, a.id) - stableUniform(seed, b.id))
}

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

type RawSuggestionRow = Omit<RawVideoRow, 'rank'>

type RawCategoryRow = RawSuggestionRow & { suggestion_category_id: number }

function recencyWeight(row: RawSuggestionRow): number {
  const ageDays = Math.max(0, Date.now() - row.published_at.getTime()) / 86_400_000
  return 1 / (1 + ageDays)
}

function isResumable(row: RawSuggestionRow): boolean {
  return row.saved_position !== null && row.saved_position > 0
}

function sampleByRecency(rows: RawSuggestionRow[], seed: number): RawSuggestionRow[] {
  return [...rows]
    .map((row) => ({ row, key: Math.pow(stableUniform(seed, row.id), 1 / recencyWeight(row)) }))
    .sort((a, b) => b.key - a.key)
    .map((entry) => entry.row)
}

function pickFromBucket(
  rows: RawSuggestionRow[],
  count: number,
  seed: number,
  maxPerChannel?: number,
): RawSuggestionRow[] {
  if (count <= 0) return []
  const resume = rows.filter(isResumable)
  const rest = sampleByRecency(
    rows.filter((r) => !isResumable(r)),
    seed,
  )
  const ordered = [...resume, ...rest]

  const perChannel = new Map<number, number>()
  const picked: RawSuggestionRow[] = []
  const overflow: RawSuggestionRow[] = []
  for (const row of ordered) {
    if (picked.length >= count) break
    if (maxPerChannel !== undefined && row.channel_id !== null) {
      const used = perChannel.get(row.channel_id) ?? 0
      if (used >= maxPerChannel) {
        overflow.push(row)
        continue
      }
      perChannel.set(row.channel_id, used + 1)
    }
    picked.push(row)
  }
  for (const row of overflow) {
    if (picked.length >= count) break
    picked.push(row)
  }
  return picked
}

@Injectable()
export class VideosService {
  private readonly logger = new Logger(VideosService.name)
  private metadataBackfillInProgress = false
  private metadataBackfillCancelRequested = false

  constructor(
    private readonly prisma: PrismaService,
    private readonly playlists: PlaylistsService,
    private readonly youtubeMetadata: YoutubeMetadataService,
    private readonly events: EventsGateway,
    private readonly configService: ConfigService,
  ) {}

  private async findExistingVideoDto(youtubeId: string): Promise<Video | null> {
    const existing = await this.prisma.video.findUnique({
      where: { youtubeId },
      include: { channel: { select: CHANNEL_SUMMARY_SELECT } },
    })
    if (!existing) return null
    const liked = await this.playlists.resolveLikedVideoIds([existing.id])
    return videoToDto(existing, liked.has(existing.id))
  }

  async getExternalVideoMetadata(youtubeId: string): Promise<Video> {
    if (!YOUTUBE_ID_REGEX.test(youtubeId)) {
      throw new BadRequestException({ code: ErrorCode.VIDEO_INVALID_YOUTUBE_ID })
    }

    const existing = await this.findExistingVideoDto(youtubeId)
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

  async materializeExternalVideo(youtubeId: string): Promise<Video> {
    if (!YOUTUBE_ID_REGEX.test(youtubeId)) {
      throw new BadRequestException({ code: ErrorCode.VIDEO_INVALID_YOUTUBE_ID })
    }

    const existing = await this.findExistingVideoDto(youtubeId)
    if (existing) return existing

    const metadata = await this.youtubeMetadata.fetchVideoMetadata(youtubeId)
    const channelId = await this.playlists.findExistingChannel({
      name: metadata.authorName,
      youtubeId: metadata.channelYoutubeId,
      avatarUrl: metadata.channelAvatarUrl,
    })

    const created = await this.prisma.video.create({
      data: {
        youtubeId,
        channelId,
        channelName: metadata.authorName,
        channelYoutubeId: metadata.channelYoutubeId || null,
        channelAvatarUrl: metadata.channelAvatarUrl,
        title: metadata.title,
        description: metadata.description,
        publishedAt: metadata.publishedAt,
        isHidden: true,
      },
      include: { channel: { select: CHANNEL_SUMMARY_SELECT } },
    })

    return videoToDto(created, false)
  }

  async backfillExternalMetadata(): Promise<void> {
    if (!this.configService.get<string>('GOOGLE_API_KEY')) {
      this.logger.warn('Video metadata backfill skipped: GOOGLE_API_KEY is not configured')
      this.events.emitVideosMetadataComplete(0, 0)
      return
    }
    if (this.metadataBackfillInProgress) {
      this.logger.warn('Video metadata backfill already in progress, skipping')
      return
    }
    this.metadataBackfillInProgress = true
    this.metadataBackfillCancelRequested = false
    let updated = 0
    let failed = 0

    try {
      const videos = await this.prisma.video.findMany({
        where: {
          isHidden: true,
          OR: [
            { description: null },
            { channelYoutubeId: null },
            { channelAvatarUrl: null },
            { duration: null },
            { viewCount: null },
          ],
        },
        select: { id: true, youtubeId: true, channelId: true, title: true },
      })

      const total = videos.length
      this.logger.log(`Starting external video metadata backfill for ${total} videos`)

      const concurrency = this.configService.get<number>('CHANNEL_METADATA_CONCURRENCY') ?? 1
      const delayMs = this.configService.get<number>('CHANNEL_METADATA_DELAY_MS') ?? 1000
      const limit = pLimit(concurrency)

      let processed = 0

      await Promise.all(
        videos.map((video, index) =>
          limit(async () => {
            if (this.metadataBackfillCancelRequested) return
            try {
              const metadata = await this.youtubeMetadata.fetchVideoMetadata(video.youtubeId)
              const channelId =
                video.channelId ??
                (await this.playlists.findExistingChannel({
                  name: metadata.authorName,
                  youtubeId: metadata.channelYoutubeId,
                  avatarUrl: metadata.channelAvatarUrl,
                }))

              await this.prisma.video.update({
                where: { id: video.id },
                data: {
                  channelId,
                  channelName: metadata.authorName,
                  channelYoutubeId: metadata.channelYoutubeId || null,
                  channelAvatarUrl: metadata.channelAvatarUrl,
                  title: metadata.title,
                  description: metadata.description,
                  publishedAt: metadata.publishedAt,
                  duration: metadata.duration,
                  viewCount: metadata.viewCount,
                },
              })
              updated++
            } catch (error) {
              failed++
              this.logger.warn(
                `Metadata backfill failed for video "${video.youtubeId}": ${describeHttpError(error)}`,
              )
            } finally {
              processed++
              this.events.emitVideosMetadataProgress(processed, total, video.title)
            }

            if (delayMs > 0 && index < videos.length - 1) {
              await sleep(delayMs)
            }
          }),
        ),
      )

      this.logger.log(
        `External video metadata backfill complete: ${updated} updated, ${failed} failed`,
      )
    } catch (error) {
      this.logger.error(`External video metadata backfill aborted: ${describeHttpError(error)}`)
    } finally {
      const cancelled = this.metadataBackfillCancelRequested
      this.metadataBackfillInProgress = false
      this.metadataBackfillCancelRequested = false
      this.events.emitVideosMetadataComplete(updated, failed, cancelled)
    }
  }

  cancelBackfillExternalMetadata(): void {
    if (this.metadataBackfillInProgress) {
      this.metadataBackfillCancelRequested = true
    }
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
      },
      likedVideoIds.has(row.id),
    )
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

    const categoryId = query.categoryId ?? null
    const channelId = query.channelId ?? null
    const includeHidden = query.includeHidden ?? false
    const includeMuted = query.includeMuted ?? false
    const hideWatched = query.hideWatched ?? false
    const hideShorts = query.hideShorts ?? false
    const hideLive = query.hideLive ?? false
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

    const where = Prisma.sql`
      WHERE (${includeHidden}::boolean IS TRUE OR v.is_hidden = false)
        AND (${includeMuted}::boolean IS TRUE OR c.id IS NULL OR c.muted = false)
        AND (${categoryId}::int IS NULL OR EXISTS (SELECT 1 FROM channel_categories cc WHERE cc.channel_id = c.id AND cc.category_id = ${categoryId}))
        AND (${channelId}::int IS NULL OR v.channel_id = ${channelId})
        AND (${hideWatched}::boolean IS FALSE OR v.watched_at IS NULL)
        AND (${hideShorts}::boolean IS FALSE OR v.is_short = false)
        AND (${hideLive}::boolean IS FALSE OR v.is_live = false)
        AND v.channel_id IS NOT NULL
        AND v.search_vector @@ to_tsquery('simple', ${tsQuery})
    `

    const [rows, countRows] = await Promise.all([
      this.prisma.$queryRaw<RawVideoRow[]>(
        Prisma.sql`
          SELECT v.id, v.youtube_id, v.channel_id, v.channel_name, v.channel_avatar_url,
                 COALESCE(c.youtube_id, v.channel_youtube_id) AS channel_youtube_id,
                 v.title, v.description,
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

    const likedVideoIds = await this.playlists.resolveLikedVideoIds(rows.map((r) => r.id))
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
      include: { channel: { select: CHANNEL_SUMMARY_SELECT } },
    })

    return videoToDto(updated, false)
  }

  async updatePosition(id: number, dto: SavePositionDto): Promise<void> {
    const isWatched = dto.duration != null && dto.position >= dto.duration - 10

    const existing = await this.prisma.video.findUnique({
      where: { id },
      select: { watchedAt: true },
    })
    if (!existing) throw new NotFoundException({ code: ErrorCode.VIDEO_NOT_FOUND })

    const watchedAt = isWatched ? (existing.watchedAt ?? new Date()) : undefined

    try {
      await this.prisma.$transaction([
        this.prisma.videoProgress.upsert({
          where: { videoId: id },
          create: {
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
            savedPosition: dto.position,
            ...(dto.duration != null ? { duration: dto.duration } : {}),
            ...(watchedAt != null ? { watchedAt } : {}),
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
    await this.playlists.addVideoToPlaylist(LIKES_SLUG, id)
  }

  async unlikeVideo(id: number): Promise<void> {
    const video = await this.prisma.video.findUnique({ where: { id } })
    if (!video) {
      throw new NotFoundException({ code: ErrorCode.VIDEO_NOT_FOUND })
    }
    await this.playlists.removeVideoFromPlaylist(LIKES_SLUG, id)
  }

  async delete(id: number): Promise<void> {
    const video = await this.prisma.video.findUnique({ where: { id } })
    if (!video) {
      throw new NotFoundException({ code: ErrorCode.VIDEO_NOT_FOUND })
    }
    await this.prisma.video.delete({ where: { id } })
  }

  async findSuggestions(
    videoId: number,
    query: VideoSuggestionsQuery = {},
  ): Promise<VideoSuggestionsResponse> {
    const source = await this.prisma.video.findUnique({
      where: { id: videoId },
      include: { channel: { select: { id: true, name: true } } },
    })
    if (!source) throw new NotFoundException({ code: ErrorCode.VIDEO_NOT_FOUND })

    const sourceChannelId = source.channel?.id ?? null
    const channel = source.channel ? { id: source.channel.id, name: source.channel.name } : null

    const includeChipMeta = query.source === undefined

    const categories =
      includeChipMeta && sourceChannelId
        ? await this.prisma.category.findMany({
            where: { muted: false, channelCategories: { some: { channelId: sourceChannelId } } },
            select: { id: true, name: true },
            orderBy: { name: 'asc' },
          })
        : []

    const excludeIds = query.excludeIds ?? []

    const hasResume =
      includeChipMeta &&
      (await this.prisma.video.findFirst({
        where: {
          id: { notIn: [videoId, ...excludeIds] },
          isHidden: false,
          watchedAt: null,
          savedPosition: { gt: 0 },
          OR: [{ channelId: null }, { channel: { muted: false } }],
        },
        select: { id: true },
      })) !== null

    if ((query.source === 'channel' || query.source === 'category') && sourceChannelId === null) {
      return { videos: [], channel, categories, hasResume }
    }

    const seed = videoId
    const displaySeed = videoId ^ SUGGESTIONS_DISPLAY_SALT

    const excludeFilter =
      excludeIds.length > 0
        ? Prisma.sql`AND v.id NOT IN (${Prisma.join(excludeIds)})`
        : Prisma.empty

    const baseWhere = Prisma.sql`
      v.id != ${videoId}
      AND v.is_hidden = false
      AND (c.id IS NULL OR c.muted = false)
      ${excludeFilter}`

    const categoryIds = categories.map((cat) => cat.id)

    const sharesCategory =
      categoryIds.length > 0
        ? Prisma.sql`
            EXISTS (
              SELECT 1 FROM channel_categories cc
              WHERE cc.channel_id = c.id AND cc.category_id IN (${Prisma.join(categoryIds)})
            )`
        : Prisma.sql`false`

    const runQuery = (filter: Prisma.Sql, order: Prisma.Sql, limit = SUGGESTIONS_LIMIT) =>
      this.prisma.$queryRaw<RawSuggestionRow[]>(
        Prisma.sql`
          SELECT
            v.id, v.youtube_id, v.channel_id, v.channel_name, v.channel_avatar_url,
            COALESCE(c.youtube_id, v.channel_youtube_id) AS channel_youtube_id,
            v.title, v.description,
            v.published_at, v.duration, v.view_count, v.is_hidden, v.is_short,
            v.is_live, v.watched_at, v.saved_position, v.created_at
          FROM videos v
          LEFT JOIN channels c ON c.id = v.channel_id
          WHERE ${baseWhere} ${filter}
          ORDER BY (v.watched_at IS NOT NULL), ${order}
          LIMIT ${limit}
        `,
      )

    const isDemoted = (r: RawSuggestionRow) => r.watched_at !== null

    let rows: RawSuggestionRow[]

    if (query.source !== undefined) {
      const sourceFilter =
        query.source === 'resume'
          ? Prisma.sql`AND v.saved_position > 0 AND v.watched_at IS NULL`
          : query.source === 'channel'
            ? Prisma.sql`AND v.channel_id = ${sourceChannelId}::int`
            : Prisma.sql`
                AND v.channel_id != ${sourceChannelId}::int
                AND EXISTS (
                  SELECT 1 FROM channel_categories cc
                  WHERE cc.channel_id = c.id AND cc.category_id = ${query.categoryId}::int
                )`
      rows = await runQuery(sourceFilter, Prisma.sql`v.published_at DESC`)
    } else {
      const recentOrder = Prisma.sql`v.published_at DESC`
      const channelFilter = Prisma.sql`AND v.channel_id = ${sourceChannelId}::int`
      const otherFilter =
        sourceChannelId === null
          ? Prisma.empty
          : Prisma.sql`AND v.channel_id != ${sourceChannelId}::int AND NOT ${sharesCategory}`

      const [channelRows, otherRows, categoryRowsAll] = await Promise.all([
        sourceChannelId !== null
          ? runQuery(channelFilter, recentOrder, SUGGESTIONS_POOL)
          : Promise.resolve([] as RawSuggestionRow[]),
        runQuery(otherFilter, recentOrder, SUGGESTIONS_POOL),
        categories.length > 0 && sourceChannelId !== null
          ? this.prisma.$queryRaw<RawCategoryRow[]>(
              Prisma.sql`
                SELECT
                  id, youtube_id, channel_id, channel_name, channel_avatar_url,
                  channel_youtube_id, title, description, published_at, duration,
                  view_count, is_hidden, is_short, is_live, watched_at, saved_position,
                  created_at, suggestion_category_id
                FROM (
                  SELECT
                    v.id, v.youtube_id, v.channel_id, v.channel_name, v.channel_avatar_url,
                    COALESCE(c.youtube_id, v.channel_youtube_id) AS channel_youtube_id,
                    v.title, v.description, v.published_at, v.duration, v.view_count,
                    v.is_hidden, v.is_short, v.is_live, v.watched_at, v.saved_position,
                    v.created_at, vcc.category_id AS suggestion_category_id,
                    ROW_NUMBER() OVER (
                      PARTITION BY vcc.category_id
                      ORDER BY (v.watched_at IS NOT NULL), v.published_at DESC
                    ) AS cat_rank
                  FROM videos v
                  JOIN channels c ON c.id = v.channel_id
                  JOIN channel_categories vcc ON vcc.channel_id = c.id
                  WHERE ${baseWhere}
                    AND v.channel_id != ${sourceChannelId}::int
                    AND vcc.category_id IN (${Prisma.join(categoryIds)})
                ) ranked
                WHERE cat_rank <= ${SUGGESTIONS_LIMIT}
                ORDER BY cat_rank
              `,
            )
          : Promise.resolve([] as RawCategoryRow[]),
      ])

      const perCategoryRows = categories.map((cat) =>
        categoryRowsAll.filter((r) => r.suggestion_category_id === cat.id),
      )

      const hasCategories = categories.length > 0
      const channelTarget = SUGGESTIONS_CHANNEL_TARGET
      const otherTarget = hasCategories
        ? SUGGESTIONS_OTHER_TARGET_WITH_CATEGORIES
        : SUGGESTIONS_LIMIT - SUGGESTIONS_CHANNEL_TARGET

      const channelFresh = channelRows.filter((r) => !isDemoted(r))
      const otherFresh = otherRows.filter((r) => !isDemoted(r))

      const categoryQuota = SUGGESTIONS_CATEGORY_QUOTA
      const perCategory = categories.map((_, i) => {
        const base = Math.floor(categoryQuota / categories.length)
        return base + (i < categoryQuota % categories.length ? 1 : 0)
      })

      const seen = new Set<number>()
      const categoryPicks: RawSuggestionRow[] = []
      const categoryLeftovers: RawSuggestionRow[] = []
      const categoryDemoted: RawSuggestionRow[] = []
      perCategoryRows.forEach((catRows, i) => {
        const fresh = catRows.filter((r) => !isDemoted(r) && !seen.has(r.id))
        fresh.forEach((r) => seen.add(r.id))
        const picks = pickFromBucket(fresh, perCategory[i], seed)
        const pickIds = new Set(picks.map((r) => r.id))
        categoryPicks.push(...picks)
        categoryLeftovers.push(...fresh.filter((r) => !pickIds.has(r.id)))
        catRows
          .filter((r) => isDemoted(r) && !seen.has(r.id))
          .forEach((r) => {
            seen.add(r.id)
            categoryDemoted.push(r)
          })
      })

      const channelPicks = pickFromBucket(channelFresh, channelTarget, seed)
      const otherPicks = pickFromBucket(
        otherFresh,
        otherTarget,
        seed,
        SUGGESTIONS_OTHER_CHANNEL_CAP,
      )
      const pickedIds = new Set([...channelPicks, ...categoryPicks, ...otherPicks].map((r) => r.id))

      const picked = [...channelPicks, ...categoryPicks, ...otherPicks]
      const leftovers = [
        ...channelFresh.filter((r) => !pickedIds.has(r.id)),
        ...categoryLeftovers,
        ...otherFresh.filter((r) => !pickedIds.has(r.id)),
      ]
      const selected = [...picked, ...leftovers].slice(0, SUGGESTIONS_LIMIT)

      const otherIds = new Set(otherFresh.map((r) => r.id))
      const priorityFresh = orderBySeed(
        selected.filter((r) => !otherIds.has(r.id)),
        displaySeed,
      )
      const otherSelected = orderBySeed(
        selected.filter((r) => otherIds.has(r.id)),
        displaySeed,
      )

      const head = [...priorityFresh, ...otherSelected].slice(0, SUGGESTIONS_PRIORITY_HEAD)
      const headIds = new Set(head.map((r) => r.id))
      const tail = orderBySeed(
        [...priorityFresh, ...otherSelected].filter((r) => !headIds.has(r.id)),
        displaySeed,
      )
      const fresh = [...head, ...tail]

      if (fresh.length < SUGGESTIONS_LIMIT) {
        const demoted = orderBySeed(
          [...channelRows.filter(isDemoted), ...categoryDemoted, ...otherRows.filter(isDemoted)],
          displaySeed,
        )
        rows = [...fresh, ...demoted.slice(0, SUGGESTIONS_LIMIT - fresh.length)]
      } else {
        rows = fresh
      }
    }

    const likedVideoIds = await this.playlists.resolveLikedVideoIds(rows.map((r) => r.id))
    const videos = rows.map((row) => this.mapRawRow(row, likedVideoIds))

    return { videos, channel, categories, hasResume }
  }
}
