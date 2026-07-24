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
import { rawRowToDto, videoToDto } from '@modules/videos/video.mapper'
import { CHANNEL_SUMMARY_SELECT } from '@modules/videos/video.select'
import { SuggestionsService } from '@modules/videos/suggestions.service'
import type { RawSuggestionRow } from '@modules/videos/suggestions-ranking'
import { describeHttpError } from '@lib/error-redaction'

const YOUTUBE_ID_REGEX = /^[\w-]{11}$/

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

type RawVideoRow = RawSuggestionRow & { rank: number }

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
    private readonly suggestions: SuggestionsService,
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
    const videos = rows.map((row) => rawRowToDto(row, likedVideoIds.has(row.id)))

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
    return this.suggestions.findSuggestions(videoId, query)
  }
}
