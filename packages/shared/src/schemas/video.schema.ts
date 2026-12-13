import { z } from 'zod'

const QueryBooleanSchema = z.preprocess((value) => {
  if (value === 'true') return true
  if (value === 'false') return false
  return value
}, z.boolean())

export const VideoSchema = z.object({
  id: z.number().int().positive(),
  youtubeId: z.string().min(1),
  channelId: z.number().int().positive().nullable(),
  channelName: z.string(),
  channelYoutubeUrl: z.string().nullable(),
  channelYoutubeId: z.string().nullable(),
  channelAvatarUrl: z.string().url().nullable(),
  title: z.string(),
  description: z.string().nullable(),
  thumbnailUrl: z.string().url().nullable(),
  publishedAt: z.string().datetime(),
  duration: z.number().int().nonnegative().nullable(),
  viewCount: z.number().int().nonnegative().nullable(),
  isHidden: z.boolean(),
  isShort: z.boolean(),
  isLive: z.boolean(),
  watchedAt: z.string().datetime().nullable(),
  savedPosition: z.number().int().nonnegative().nullable(),
  createdAt: z.string().datetime(),
  isLiked: z.boolean(),
  isEphemeral: z.boolean().optional(),
})

export const VideoListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  categoryId: z.coerce.number().int().positive().optional(),
  channelId: z.coerce.number().int().positive().optional(),
  includeHidden: QueryBooleanSchema.optional(),
  includeMuted: QueryBooleanSchema.optional(),
  hideWatched: QueryBooleanSchema.optional(),
  excludeWatched: QueryBooleanSchema.optional(),
  hideShorts: QueryBooleanSchema.optional(),
  hideLive: QueryBooleanSchema.optional(),
  q: z.string().trim().min(1).max(200).optional(),
  sort: z.enum(['publishedAt', 'createdAt', 'viewCount']).optional(),
  order: z.enum(['asc', 'desc']).optional(),
})

export const VideoCountQuerySchema = VideoListQuerySchema.pick({ q: true, hideWatched: true })

export const VideoCountResponseSchema = z.object({
  total: z.number().int().nonnegative(),
})

export const VideoListResponseSchema = z.object({
  videos: z.array(VideoSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  totalPages: z.number().int().nonnegative(),
})

export const HideVideoSchema = z.object({
  isHidden: z.boolean(),
})

export const MaterializeExternalVideoSchema = z.object({
  youtubeId: z.string().regex(/^[\w-]{11}$/),
})

export const SavePositionSchema = z.object({
  position: z.number().int().nonnegative().max(86400),
  duration: z.number().int().positive().max(86400).optional(),
})

export const VideoSuggestionsQuerySchema = z
  .object({
    source: z.enum(['channel', 'category', 'resume']).optional(),
    categoryId: z.coerce.number().int().positive().optional(),
    excludeIds: z
      .string()
      .regex(/^\d+(,\d+)*$/)
      .transform((value) => value.split(',').map(Number))
      .refine((ids) => ids.length <= 200, {
        message: 'excludeIds cannot contain more than 200 ids',
      })
      .optional(),
  })
  .refine((data) => data.source !== 'category' || data.categoryId !== undefined, {
    message: 'categoryId is required when source is category',
  })

export const VideoSuggestionsResponseSchema = z.object({
  videos: z.array(VideoSchema),
  channel: z.object({ id: z.number().int().positive(), name: z.string() }).nullable(),
  categories: z.array(z.object({ id: z.number().int().positive(), name: z.string() })),
  hasResume: z.boolean(),
})

export type Video = z.infer<typeof VideoSchema>
export type HideVideoDto = z.infer<typeof HideVideoSchema>
export type MaterializeExternalVideoDto = z.infer<typeof MaterializeExternalVideoSchema>
export type SavePositionDto = z.infer<typeof SavePositionSchema>
export type VideoListQuery = z.infer<typeof VideoListQuerySchema>
export type VideoCountQuery = z.infer<typeof VideoCountQuerySchema>
export type VideoCountResponse = z.infer<typeof VideoCountResponseSchema>
export type VideoListResponse = z.infer<typeof VideoListResponseSchema>
export type VideoSuggestionsQuery = z.infer<typeof VideoSuggestionsQuerySchema>
export type VideoSuggestionsResponse = z.infer<typeof VideoSuggestionsResponseSchema>
