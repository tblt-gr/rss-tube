import { Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import type {
  CategoryDistributionItem,
  StatsPeriod,
  StatsQuery,
  StatsResponse,
  TopChannelItem,
  TopVideoItem,
} from '@shared/schemas/stats.schema'
import { buildYoutubeThumbnailUrl } from '@shared/youtube-thumbnails'
import { LIKES_SLUG } from '@shared/constants'
import { PrismaService } from '@database/prisma.service'

type CacheEntry = { data: StatsResponse; expiresAt: number }
const CACHE_TTL = 120_000

@Injectable()
export class StatsService {
  private readonly cache = new Map<string, CacheEntry>()

  constructor(private readonly prisma: PrismaService) {}

  async getStats(query: StatsQuery): Promise<StatsResponse> {
    const cached = this.cache.get(query.period)
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data
    }

    const { cutoff, periodStart } = this.getPeriodCutoff(query.period)
    const cutoffFilter = cutoff ? Prisma.sql`AND ws.started_at >= ${cutoff}` : Prisma.empty

    const [summaryRows, topVideoRows, topChannelRows, categoryRows] = await Promise.all([
      this.querySummary(cutoffFilter),
      this.queryTopVideos(cutoffFilter),
      this.queryTopChannels(cutoffFilter),
      this.queryCategoryDistribution(cutoffFilter),
    ])

    const summary = summaryRows[0]
    if (!summary) throw new Error('Unexpected empty summary result')

    const likedVideoIds = await this.resolveLikedVideoIds(topVideoRows.map((row) => row.video_id))

    const result: StatsResponse = {
      period: query.period,
      periodStart,
      summary: {
        totalWatchTimeSeconds: summary.total_watch_time_seconds,
        totalVideosWatched: summary.total_videos_watched,
        totalChannelsWatched: summary.total_channels_watched,
        longestSessionSeconds: summary.longest_session_seconds,
      },
      topVideos: topVideoRows.map(
        (row): TopVideoItem => ({
          videoId: row.video_id,
          youtubeId: row.youtube_id,
          title: row.title,
          description: row.description,
          publishedAt: row.published_at.toISOString(),
          channelId: row.channel_id,
          channelName: row.channel_name,
          channelYoutubeId: row.channel_youtube_id,
          channelAvatarUrl: row.channel_avatar_url,
          thumbnailUrl: buildYoutubeThumbnailUrl(row.youtube_id),
          duration: row.duration,
          viewCount: row.view_count,
          watchedAt: row.watched_at?.toISOString() ?? null,
          savedPosition: row.saved_position,
          createdAt: row.created_at.toISOString(),
          isLiked: likedVideoIds.has(row.video_id),
          watchTimeSeconds: row.watch_time_seconds,
          viewsCount: row.views_count,
        }),
      ),
      topChannels: topChannelRows.map(
        (row): TopChannelItem => ({
          channelName: row.channel_name,
          channelYoutubeId: row.channel_youtube_id,
          avatarUrl: row.avatar_url,
          categoryName: row.category_name,
          watchTimeSeconds: row.watch_time_seconds,
          viewsCount: row.views_count,
        }),
      ),
      categoryDistribution: categoryRows.map(
        (row): CategoryDistributionItem => ({
          categoryId: row.category_id,
          categoryName: row.category_name,
          watchTimeSeconds: row.watch_time_seconds,
          viewsCount: row.views_count,
        }),
      ),
    }

    this.cache.set(query.period, { data: result, expiresAt: Date.now() + CACHE_TTL })
    return result
  }

  getPeriodCutoff(period: StatsPeriod): { cutoff: Date | null; periodStart: string | null } {
    let cutoff: Date | null = null
    if (period === '7d') {
      cutoff = new Date(Date.now() - 7 * 24 * 3600_000)
    } else if (period === '30d') {
      cutoff = new Date(Date.now() - 30 * 24 * 3600_000)
    } else if (period === 'year') {
      cutoff = new Date(new Date().getFullYear(), 0, 1)
    }
    return { cutoff, periodStart: cutoff?.toISOString() ?? null }
  }

  private async querySummary(cutoffFilter: Prisma.Sql) {
    return this.prisma.$queryRaw<
      [
        {
          total_watch_time_seconds: number
          total_videos_watched: number
          total_channels_watched: number
          longest_session_seconds: number
        },
      ]
    >(
      Prisma.sql`
        SELECT
          COALESCE(SUM(ws.watched_duration), 0)::int AS total_watch_time_seconds,
          COUNT(DISTINCT ws.video_id)::int AS total_videos_watched,
          COUNT(
            DISTINCT COALESCE(
              'youtube:' || COALESCE(c.youtube_id, v.channel_youtube_id),
              'channel:' || c.id::text,
              'name:' || v.channel_name
            )
          )::int AS total_channels_watched,
          COALESCE(MAX(ws.watched_duration), 0)::int AS longest_session_seconds
        FROM watch_sessions ws
        INNER JOIN videos v ON v.id = ws.video_id
        LEFT JOIN channels c ON c.id = v.channel_id
        WHERE 1=1 ${cutoffFilter}
      `,
    )
  }

  private async queryTopVideos(cutoffFilter: Prisma.Sql) {
    return this.prisma.$queryRaw<
      {
        video_id: number
        youtube_id: string
        title: string
        description: string | null
        published_at: Date
        channel_id: number | null
        channel_name: string
        channel_youtube_id: string | null
        channel_avatar_url: string | null
        duration: number | null
        view_count: number | null
        watched_at: Date | null
        saved_position: number | null
        created_at: Date
        watch_time_seconds: number
        views_count: number
      }[]
    >(
      Prisma.sql`
        SELECT
          v.id AS video_id,
          v.youtube_id,
          v.title,
          v.description,
          v.published_at,
          v.channel_id,
          v.channel_name,
          COALESCE(c.youtube_id, v.channel_youtube_id) AS channel_youtube_id,
          MAX(c.avatar_url) AS channel_avatar_url,
          v.duration,
          v.view_count,
          v.watched_at,
          v.saved_position,
          v.created_at,
          SUM(ws.watched_duration)::int AS watch_time_seconds,
          COUNT(ws.id)::int AS views_count
        FROM watch_sessions ws
        INNER JOIN videos v ON v.id = ws.video_id
        LEFT JOIN channels c ON c.id = v.channel_id
        WHERE 1=1 ${cutoffFilter}
        GROUP BY v.id, v.youtube_id, v.title, v.description, v.published_at, v.channel_id, v.channel_name, c.youtube_id, v.channel_youtube_id
        ORDER BY watch_time_seconds DESC
        LIMIT 10
      `,
    )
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

  private async queryTopChannels(cutoffFilter: Prisma.Sql) {
    return this.prisma.$queryRaw<
      {
        channel_name: string
        channel_youtube_id: string | null
        avatar_url: string | null
        category_name: string | null
        watch_time_seconds: number
        views_count: number
      }[]
    >(
      Prisma.sql`
        WITH channel_watch_stats AS (
          SELECT
            COALESCE(
              'youtube:' || COALESCE(c.youtube_id, v.channel_youtube_id),
              'channel:' || c.id::text,
              'name:' || v.channel_name
            ) AS channel_identity,
            COALESCE(MAX(c.name), MAX(v.channel_name)) AS channel_name,
            MAX(COALESCE(c.youtube_id, v.channel_youtube_id)) AS channel_youtube_id,
            MAX(c.avatar_url) AS avatar_url,
            MAX(c.id) AS channel_db_id,
            SUM(ws.watched_duration)::int AS watch_time_seconds,
            COUNT(ws.id)::int AS views_count
          FROM watch_sessions ws
          INNER JOIN videos v ON v.id = ws.video_id
          LEFT JOIN channels c ON c.id = v.channel_id
          WHERE 1=1 ${cutoffFilter}
          GROUP BY channel_identity
        )
        SELECT
          cws.channel_name,
          cws.channel_youtube_id,
          cws.avatar_url,
          MAX(cat.name) AS category_name, -- arbitrarily picks one category for multi-category channels (backward compat)
          cws.watch_time_seconds,
          cws.views_count
        FROM channel_watch_stats cws
        LEFT JOIN channel_categories cc ON cc.channel_id = cws.channel_db_id
        LEFT JOIN categories cat ON cat.id = cc.category_id
        GROUP BY cws.channel_name, cws.channel_youtube_id, cws.avatar_url, cws.watch_time_seconds, cws.views_count
        ORDER BY cws.watch_time_seconds DESC
        LIMIT 10
      `,
    )
  }

  private async queryCategoryDistribution(cutoffFilter: Prisma.Sql) {
    return this.prisma.$queryRaw<
      {
        category_id: number | null
        category_name: string | null
        watch_time_seconds: number
        views_count: number
      }[]
    >(
      Prisma.sql`
        SELECT
          cat.id AS category_id,
          cat.name AS category_name,
          SUM(ws.watched_duration)::int AS watch_time_seconds,
          COUNT(ws.id)::int AS views_count
        FROM watch_sessions ws
        INNER JOIN videos v ON v.id = ws.video_id
        LEFT JOIN channels c ON c.id = v.channel_id
        LEFT JOIN channel_categories cc ON cc.channel_id = c.id
        LEFT JOIN categories cat ON cat.id = cc.category_id
        WHERE 1=1 ${cutoffFilter}
        GROUP BY cat.id, cat.name
        ORDER BY watch_time_seconds DESC
      `,
    )
  }
}
