import { z } from 'zod'
import { FilterFieldSchema, FilterModeSchema } from './channel-filter.schema.js'
import { UpdateSettingsSchema } from './settings.schema.js'

export const CategoryDumpSchema = z.object({
  name: z.string().min(1).max(100),
  position: z.number().int().nonnegative(),
  muted: z.boolean(),
})

export const ChannelFilterDumpSchema = z.object({
  field: FilterFieldSchema,
  mode: FilterModeSchema,
  expressions: z.array(z.string().min(1).max(200)),
})

export const ChannelDumpSchema = z
  .object({
    rssUrl: z.string().url(),
    name: z.string().min(1).max(255),
    youtubeId: z.string().optional().default(''),
    avatarUrl: z.string().url().nullable(),
    categoryName: z.string().nullable(),
    muted: z.boolean(),
    filterShorts: z.boolean().optional().default(false),
    filterLive: z.boolean().optional().default(false),
    lastFetchedAt: z.string().datetime().nullable(),
    filters: z.array(ChannelFilterDumpSchema).optional().default([]),
  })
  .superRefine((channel, ctx) => {
    const youtubeId =
      channel.youtubeId.trim() || new URL(channel.rssUrl).searchParams.get('channel_id')
    if (!youtubeId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['rssUrl'],
        message: 'Channel dump must include youtubeId or an RSS channel_id',
      })
    }
  })

export const GlobalFilterDumpSchema = z.object({
  field: FilterFieldSchema,
  expressions: z.array(z.string().min(1).max(200)),
})

export const PlaylistItemDumpSchema = z.object({
  videoYoutubeId: z.string(),
  position: z.number().int(),
})

export const PlaylistDumpSchema = z.object({
  name: z.string().min(1).max(255),
  slug: z.string().min(1).max(255),
  type: z.enum(['DEFAULT', 'WATCH_LATER', 'LIKES']).optional(),
  thumbnailUrl: z.string().url().nullable().optional(),
  items: z.array(PlaylistItemDumpSchema).optional(),
})

export const VideoDumpSchema = z.object({
  youtubeId: z.string(),
  channelRssUrl: z.string().url().nullable(),
  channelName: z.string(),
  channelAvatarUrl: z.string().url().nullable(),
  channelYoutubeUrl: z.string().url().nullable().optional(),
  title: z.string(),
  description: z.string().nullable(),
  thumbnailUrl: z.string().url().nullable(),
  publishedAt: z.string().datetime(),
  duration: z.number().int().nullable(),
  viewCount: z.number().int().nullable(),
  isHidden: z.boolean(),
  isShort: z.boolean(),
  isLive: z.boolean(),
  watchedAt: z.string().datetime().nullable(),
  savedPosition: z.number().int().nullable(),
})

export const MarkerDumpSchema = z.object({
  videoYoutubeId: z.string(),
  position: z.number().int(),
  note: z.string().nullable(),
})

export const AppDumpSchema = z.object({
  version: z.literal('1'),
  exportedAt: z.string().datetime(),
  settings: UpdateSettingsSchema,
  categories: z.array(CategoryDumpSchema),
  channels: z.array(ChannelDumpSchema),
  globalFilters: z.array(GlobalFilterDumpSchema),
  playlists: z.array(PlaylistDumpSchema),
  videos: z.array(VideoDumpSchema).optional(),
  markers: z.array(MarkerDumpSchema).optional(),
})

export type CategoryDump = z.infer<typeof CategoryDumpSchema>
export type ChannelFilterDump = z.infer<typeof ChannelFilterDumpSchema>
export type ChannelDump = z.infer<typeof ChannelDumpSchema>
export type GlobalFilterDump = z.infer<typeof GlobalFilterDumpSchema>
export type PlaylistItemDump = z.infer<typeof PlaylistItemDumpSchema>
export type PlaylistDump = z.infer<typeof PlaylistDumpSchema>
export type VideoDump = z.infer<typeof VideoDumpSchema>
export type MarkerDump = z.infer<typeof MarkerDumpSchema>
export type AppDump = z.infer<typeof AppDumpSchema>
