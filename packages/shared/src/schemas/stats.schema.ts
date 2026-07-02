import { z } from 'zod'

export const StatsPeriodSchema = z.enum(['7d', '30d', 'year', 'all'])

export const StatsQuerySchema = z.object({
  period: StatsPeriodSchema.default('7d'),
})

export const StatsSummarySchema = z.object({
  totalWatchTimeSeconds: z.number().int().nonnegative(),
  totalVideosWatched: z.number().int().nonnegative(),
  totalChannelsWatched: z.number().int().nonnegative(),
  longestSessionSeconds: z.number().int().nonnegative(),
})

export const TopVideoItemSchema = z.object({
  videoId: z.number().int().positive(),
  youtubeId: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  publishedAt: z.string().datetime(),
  channelId: z.number().int().positive().nullable(),
  channelName: z.string(),
  channelYoutubeId: z.string().nullable(),
  channelAvatarUrl: z.string().nullable(),
  thumbnailUrl: z.string(),
  duration: z.number().int().nonnegative().nullable(),
  viewCount: z.number().int().nonnegative().nullable(),
  watchedAt: z.string().datetime().nullable(),
  savedPosition: z.number().int().nonnegative().nullable(),
  createdAt: z.string().datetime(),
  isLiked: z.boolean(),
  watchTimeSeconds: z.number().int().nonnegative(),
  viewsCount: z.number().int().nonnegative(),
})

export const TopChannelItemSchema = z.object({
  channelName: z.string(),
  channelYoutubeId: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  categoryName: z.string().nullable(),
  watchTimeSeconds: z.number().int().nonnegative(),
  viewsCount: z.number().int().nonnegative(),
})

export const CategoryDistributionItemSchema = z.object({
  categoryId: z.number().int().nullable(),
  categoryName: z.string().nullable(),
  watchTimeSeconds: z.number().int().nonnegative(),
  viewsCount: z.number().int().nonnegative(),
})

export const StatsResponseSchema = z.object({
  period: StatsPeriodSchema,
  periodStart: z.string().datetime().nullable(),
  summary: StatsSummarySchema,
  topVideos: z.array(TopVideoItemSchema),
  topChannels: z.array(TopChannelItemSchema),
  categoryDistribution: z.array(CategoryDistributionItemSchema),
})

export type StatsPeriod = z.infer<typeof StatsPeriodSchema>
export type StatsQuery = z.infer<typeof StatsQuerySchema>
export type StatsSummary = z.infer<typeof StatsSummarySchema>
export type TopVideoItem = z.infer<typeof TopVideoItemSchema>
export type TopChannelItem = z.infer<typeof TopChannelItemSchema>
export type CategoryDistributionItem = z.infer<typeof CategoryDistributionItemSchema>
export type StatsResponse = z.infer<typeof StatsResponseSchema>
