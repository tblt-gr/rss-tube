import { z } from 'zod'

export const PlaylistSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1).max(255),
  isDefault: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  videoCount: z.number().int().nonnegative().optional(),
  thumbnailUrl: z.string().nullable().optional(),
})

export const PlaylistItemSchema = z.object({
  id: z.number().int().positive(),
  playlistId: z.number().int().positive(),
  videoId: z.number().int().positive(),
  position: z.number().int().nonnegative(),
  addedAt: z.string().datetime(),
})

export const CreatePlaylistSchema = z.object({
  name: z.string().min(1).max(255),
})

export const UpdatePlaylistSchema = z.object({
  name: z.string().min(1).max(255),
})

export const AddVideoToPlaylistSchema = z.object({
  videoId: z.number().int().positive(),
})

export type Playlist = z.infer<typeof PlaylistSchema>
export type PlaylistItem = z.infer<typeof PlaylistItemSchema>
export type CreatePlaylistDto = z.infer<typeof CreatePlaylistSchema>
export type UpdatePlaylistDto = z.infer<typeof UpdatePlaylistSchema>
export type AddVideoToPlaylistDto = z.infer<typeof AddVideoToPlaylistSchema>
