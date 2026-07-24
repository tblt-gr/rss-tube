import { Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import type { VideoSuggestionsQuery, VideoSuggestionsResponse } from '@shared/schemas/video.schema'
import { ErrorCode } from '@shared/errors'
import { PrismaService } from '@database/prisma.service'
import { PlaylistsService } from '@modules/playlists/playlists.service'
import { rawRowToDto } from '@modules/videos/video.mapper'
import { assembleDefaultSuggestions, SUGGESTIONS_LIMIT } from '@modules/videos/suggestions-ranking'
import type { RawCategoryRow, RawSuggestionRow } from '@modules/videos/video-row.types'

const SUGGESTIONS_POOL = 40

const SUGGESTIONS_DISPLAY_SALT = 0x7f4a1c3b

@Injectable()
export class SuggestionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly playlists: PlaylistsService,
  ) {}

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

      const [channelRows, otherRows, categoryRows] = await Promise.all([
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

      rows = assembleDefaultSuggestions({
        channelRows,
        otherRows,
        categoryRows,
        categories,
        seed,
        displaySeed,
      })
    }

    const likedVideoIds = await this.playlists.resolveLikedVideoIds(rows.map((r) => r.id))
    const videos = rows.map((row) => rawRowToDto(row, likedVideoIds.has(row.id)))

    return { videos, channel, categories, hasResume }
  }
}
