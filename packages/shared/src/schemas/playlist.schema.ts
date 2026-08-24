import { z } from 'zod'
import { DEFAULT_PAGE_LIMIT } from '../constants.js'
import { VideoSchema } from './video.schema.js'

export const PlaylistTypeSchema = z.enum(['DEFAULT', 'WATCH_LATER', 'LIKES'])
export type PlaylistType = z.infer<typeof PlaylistTypeSchema>

export const PlaylistSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1).max(255),
  slug: z.string().min(1).max(255),
  type: PlaylistTypeSchema,
  thumbnailUrl: z.string().url().nullable().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  videoCount: z.number().int().nonnegative().optional(),
})

export const PlaylistItemSchema = z.object({
  id: z.number().int().positive(),
  playlistId: z.number().int().positive(),
  videoId: z.number().int().positive(),
  position: z.number().int().nonnegative(),
  addedAt: z.string().datetime(),
})

export const PlaylistWithVideosSchema = PlaylistSchema.extend({
  videos: z.array(
    PlaylistItemSchema.extend({
      video: VideoSchema,
    }),
  ),
})

export const PlaylistListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(DEFAULT_PAGE_LIMIT),
  q: z.string().trim().min(1).max(200).optional(),
  sort: z.enum(['default', 'az', 'recentlyAdded']).optional(),
  systemTypes: z
    .preprocess(
      (value) => (typeof value === 'string' ? value.split(',').filter(Boolean) : value),
      z.array(PlaylistTypeSchema).optional(),
    )
    .optional(),
})

export const PlaylistListResponseSchema = z.object({
  playlists: z.array(PlaylistSchema),
  page: z.number().int().positive(),
  totalPages: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
})

export const PlaylistDetailQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  sort: z
    .enum([
      'position',
      'dateAddedNewest',
      'dateAddedOldest',
      'publishedNewest',
      'publishedOldest',
      'mostPopular',
    ])
    .optional(),
  q: z.string().trim().min(1).max(200).optional(),
})

export const PlaylistDetailResponseSchema = z.object({
  slug: z.string(),
  name: z.string(),
  type: PlaylistTypeSchema,
  thumbnailUrl: z.string().nullable(),
  updatedAt: z.string().datetime(),
  videoCount: z.number().int().nonnegative(),
  videos: z.array(PlaylistItemSchema.extend({ video: VideoSchema })),
  page: z.number().int().positive(),
  totalPages: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
})

export const PlaylistVideoIdsResponseSchema = z.object({
  ids: z.array(z.number().int().positive()),
})

export const PlaylistNamesResponseSchema = z.array(z.string())

export const CreatePlaylistSchema = z.object({
  name: z.string().min(1).max(255),
})

export const UpdatePlaylistSchema = z.object({
  name: z.string().min(1).max(255),
})

export const AddVideoToPlaylistSchema = z.object({
  videoId: z.number().int().positive(),
})

export const AddExternalVideoToPlaylistSchema = z.object({
  youtubeUrl: z.string().min(1).max(2048),
})

export const MoveVideoInPlaylistSchema = z.object({ direction: z.enum(['first', 'last']) })
export type MoveVideoInPlaylistDto = z.infer<typeof MoveVideoInPlaylistSchema>

export const ReorderPlaylistSchema = z.object({
  videoIds: z.array(z.number().int().positive()).min(1),
})
export type ReorderPlaylistDto = z.infer<typeof ReorderPlaylistSchema>

export const SetPlaylistThumbnailSchema = z.object({ videoId: z.number().int().positive() })
export type SetPlaylistThumbnailDto = z.infer<typeof SetPlaylistThumbnailSchema>

export const PlaylistVideoResponseSchema = z.object({
  playlistItem: PlaylistItemSchema,
  video: VideoSchema,
})

export type Playlist = z.infer<typeof PlaylistSchema>
export type PlaylistItem = z.infer<typeof PlaylistItemSchema>
export type PlaylistWithVideos = z.infer<typeof PlaylistWithVideosSchema>
export type PlaylistListQuery = z.infer<typeof PlaylistListQuerySchema>
export type PlaylistListResponse = z.infer<typeof PlaylistListResponseSchema>
export type PlaylistDetailQuery = z.infer<typeof PlaylistDetailQuerySchema>
export type PlaylistDetailResponse = z.infer<typeof PlaylistDetailResponseSchema>
export type PlaylistVideoIdsResponse = z.infer<typeof PlaylistVideoIdsResponseSchema>
export type PlaylistNamesResponse = z.infer<typeof PlaylistNamesResponseSchema>
export type CreatePlaylistDto = z.infer<typeof CreatePlaylistSchema>
export type UpdatePlaylistDto = z.infer<typeof UpdatePlaylistSchema>
export type AddVideoToPlaylistDto = z.infer<typeof AddVideoToPlaylistSchema>
export type AddExternalVideoToPlaylistDto = z.infer<typeof AddExternalVideoToPlaylistSchema>
export type PlaylistVideoResponse = z.infer<typeof PlaylistVideoResponseSchema>
