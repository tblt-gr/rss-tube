import { z } from 'zod'
import { FilterFieldSchema, FilterModeSchema } from './channel-filter.schema.js'
import { UpdateSettingsSchema } from './settings.schema.js'

const MAX_CATEGORIES = 5_000
const MAX_CHANNELS = 20_000
const MAX_GLOBAL_FILTERS = 10_000
const MAX_PLAYLISTS = 10_000
const MAX_VIDEOS = 500_000
const MAX_MARKERS = 500_000
const MAX_WATCH_SESSIONS = 1_000_000

export const CategoryDumpSchema = z
  .object({
    name: z.string().min(1).max(100),
    position: z.number().int().nonnegative(),
    muted: z.boolean(),
  })
  .strip()

export const ChannelFilterDumpSchema = z
  .object({
    field: FilterFieldSchema,
    mode: FilterModeSchema,
    expressions: z.array(z.string().min(1).max(200)),
    isEnabled: z.boolean().optional().default(true),
  })
  .strip()

export const ChannelDumpSchema = z
  .object({
    name: z.string().min(1).max(255),
    youtubeId: z.string().trim().min(1).max(50),
    avatarUrl: z.string().url().nullable(),
    bannerUrl: z.string().url().nullable().optional(),
    categoryName: z.string().nullable().optional(),
    categoryNames: z.array(z.string()).optional().default([]),
    muted: z.boolean(),
    filterShorts: z.boolean().optional().default(false),
    filterLive: z.boolean().optional().default(false),
    lastFetchedAt: z.string().datetime().nullable(),
    filters: z.array(ChannelFilterDumpSchema).optional().default([]),
  })
  .strip()

export const GlobalFilterDumpSchema = z
  .object({
    field: FilterFieldSchema,
    expressions: z.array(z.string().min(1).max(200)),
    isEnabled: z.boolean().optional().default(true),
  })
  .strip()

export const PlaylistItemDumpSchema = z
  .object({
    videoYoutubeId: z.string(),
    position: z.number().int(),
  })
  .strip()

export const PlaylistDumpSchema = z
  .object({
    name: z.string().min(1).max(255),
    slug: z.string().min(1).max(255),
    type: z.enum(['DEFAULT', 'WATCH_LATER', 'LIKES']).optional(),
    thumbnailUrl: z.string().url().nullable().optional(),
    thumbnailVideoYoutubeId: z.string().nullable().optional(),
    items: z.array(PlaylistItemDumpSchema).optional(),
  })
  .strip()

export const VideoDumpSchema = z
  .object({
    youtubeId: z.string(),
    channelYoutubeId: z.string().trim().min(1).max(50).nullable(),
    channelName: z.string(),
    channelAvatarUrl: z.string().url().nullable(),
    channelYoutubeUrl: z.string().url().nullable().optional(),
    title: z.string(),
    description: z.string().nullable(),
    thumbnailUrl: z.string().url().nullable().optional(),
    publishedAt: z.string().datetime(),
    duration: z.number().int().nullable(),
    viewCount: z.number().int().nullable(),
    isHidden: z.boolean(),
    isShort: z.boolean(),
    isLive: z.boolean(),
    watchedAt: z.string().datetime().nullable().optional().default(null),
    savedPosition: z.number().int().nullable(),
  })
  .strip()

export const MarkerDumpSchema = z
  .object({
    videoYoutubeId: z.string(),
    position: z.number().int(),
    note: z.string().nullable(),
  })
  .strip()

export const WatchSessionDumpSchema = z
  .object({
    videoYoutubeId: z.string(),
    startedAt: z.string().datetime(),
    endedAt: z.string().datetime().nullable(),
    watchedDuration: z.number().int(),
    maxPosition: z.number().int(),
    completionState: z.enum(['IN_PROGRESS', 'COMPLETED', 'INTERRUPTED']),
  })
  .strip()

export const AppDumpSchema = z
  .object({
    version: z.literal('1'),
    exportedAt: z.string().datetime(),
    settings: UpdateSettingsSchema,
    categories: z.array(CategoryDumpSchema).max(MAX_CATEGORIES),
    channels: z.array(ChannelDumpSchema).max(MAX_CHANNELS),
    globalFilters: z.array(GlobalFilterDumpSchema).max(MAX_GLOBAL_FILTERS),
    playlists: z.array(PlaylistDumpSchema).max(MAX_PLAYLISTS),
    videos: z.array(VideoDumpSchema).max(MAX_VIDEOS).optional(),
    markers: z.array(MarkerDumpSchema).max(MAX_MARKERS).optional(),
    watchSessions: z.array(WatchSessionDumpSchema).max(MAX_WATCH_SESSIONS).optional(),
  })
  .strip()

export const ImportDataTypeSchema = z.enum([
  'categoriesAndChannels',
  'globalFilters',
  'playlists',
  'videos',
  'markers',
  'watchSessionsAndProgress',
  'settings',
])
export type ImportDataType = z.infer<typeof ImportDataTypeSchema>

export const ImportModeSchema = z.enum(['replace', 'merge'])
export type ImportMode = z.infer<typeof ImportModeSchema>

export const ImportOptionsSchema = z.object({
  mode: ImportModeSchema,
  types: z.array(ImportDataTypeSchema).min(1),
})
export type ImportOptions = z.infer<typeof ImportOptionsSchema>

export const ImportSummarySchema = z.object({
  categories: z.object({ created: z.number(), skipped: z.number() }),
  channels: z.object({ created: z.number(), skipped: z.number() }),
  globalFilters: z.object({ created: z.number(), skipped: z.number() }),
  playlists: z.object({ created: z.number(), skipped: z.number(), renamed: z.number() }),
  videos: z.object({ created: z.number(), skipped: z.number() }),
  markers: z.object({ created: z.number(), skipped: z.number() }),
  watchSessions: z.object({ created: z.number() }),
  videosUpdated: z.number(),
  settings: z.object({ applied: z.boolean() }),
})
export type ImportSummary = z.infer<typeof ImportSummarySchema>

export type CategoryDump = z.infer<typeof CategoryDumpSchema>
export type ChannelFilterDump = z.infer<typeof ChannelFilterDumpSchema>
export type ChannelDump = z.infer<typeof ChannelDumpSchema>
export type GlobalFilterDump = z.infer<typeof GlobalFilterDumpSchema>
export type PlaylistItemDump = z.infer<typeof PlaylistItemDumpSchema>
export type PlaylistDump = z.infer<typeof PlaylistDumpSchema>
export type VideoDump = z.infer<typeof VideoDumpSchema>
export type MarkerDump = z.infer<typeof MarkerDumpSchema>
export type WatchSessionDump = z.infer<typeof WatchSessionDumpSchema>
export type AppDump = z.infer<typeof AppDumpSchema>
