import { z } from 'zod'
import { DEFAULT_PAGE_LIMIT } from '../constants.js'
import { ChannelFilterSchema } from './channel-filter.schema.js'

export const ChannelSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1).max(255),
  avatarUrl: z.string().url().nullable(),
  bannerUrl: z.string().url().nullable(),
  categoryIds: z.array(z.number().int().positive()),
  muted: z.boolean(),
  filterShorts: z.boolean(),
  filterLive: z.boolean(),
  filterPreviews: z.array(ChannelFilterSchema).optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  youtubeChannelId: z.string().nullable(),
})

export const ChannelListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(DEFAULT_PAGE_LIMIT),
  search: z.string().trim().max(255).optional(),
})

export const ChannelListResponseSchema = z.object({
  channels: z.array(ChannelSchema),
  page: z.number().int().positive(),
  totalPages: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
})

export const ResolveChannelQuerySchema = z.object({
  input: z.string().trim().min(1).max(255),
})

export const ResolveChannelResponseSchema = z.object({
  youtubeChannelId: z.string(),
  name: z.string().nullable(),
})

const uniqueIds = (ids: number[]) => new Set(ids).size === ids.length

export const CreateChannelSchema = z.object({
  input: z.string().trim().min(1).max(500),
  categoryIds: z
    .array(z.number().int().positive())
    .refine(uniqueIds, { message: 'Duplicate category IDs' })
    .optional()
    .default([]),
})

export const UpdateChannelSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  avatarUrl: z
    .string()
    .url()
    .refine((u) => u.startsWith('https://'), { message: 'Avatar URL must use HTTPS' })
    .nullable()
    .optional(),
  bannerUrl: z
    .string()
    .url()
    .refine((u) => u.startsWith('https://'), { message: 'Banner URL must use HTTPS' })
    .nullable()
    .optional(),
  categoryIds: z
    .array(z.number().int().positive())
    .refine(uniqueIds, { message: 'Duplicate category IDs' })
    .optional(),
  muted: z.boolean().optional(),
  filterShorts: z.boolean().optional(),
  filterLive: z.boolean().optional(),
})

export const DeleteChannelSchema = z.object({
  keepVideosInFeed: z.boolean().optional().default(false),
})

export type Channel = z.infer<typeof ChannelSchema>
export type ChannelListQuery = z.infer<typeof ChannelListQuerySchema>
export type ChannelListResponse = z.infer<typeof ChannelListResponseSchema>
export type ResolveChannelQuery = z.infer<typeof ResolveChannelQuerySchema>
export type ResolveChannelResponse = z.infer<typeof ResolveChannelResponseSchema>
export type CreateChannelDto = z.infer<typeof CreateChannelSchema>
export type UpdateChannelDto = z.infer<typeof UpdateChannelSchema>
export type DeleteChannelDto = z.infer<typeof DeleteChannelSchema>
