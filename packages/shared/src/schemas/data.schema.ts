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

export const ChannelDumpSchema = z.object({
  rssUrl: z.string().url(),
  name: z.string().min(1).max(255),
  avatarUrl: z.string().url().nullable(),
  categoryName: z.string().nullable(),
  muted: z.boolean(),
  filterShorts: z.boolean(),
  filterLive: z.boolean(),
  filters: z.array(ChannelFilterDumpSchema),
})

export const GlobalFilterDumpSchema = z.object({
  field: FilterFieldSchema,
  expressions: z.array(z.string().min(1).max(200)),
})

export const PlaylistDumpSchema = z.object({
  name: z.string().min(1).max(255),
  slug: z.string().min(1).max(255),
})

export const AppDumpSchema = z.object({
  version: z.literal('1'),
  exportedAt: z.string().datetime(),
  settings: UpdateSettingsSchema,
  categories: z.array(CategoryDumpSchema),
  channels: z.array(ChannelDumpSchema),
  globalFilters: z.array(GlobalFilterDumpSchema),
  playlists: z.array(PlaylistDumpSchema),
})

export type CategoryDump = z.infer<typeof CategoryDumpSchema>
export type ChannelFilterDump = z.infer<typeof ChannelFilterDumpSchema>
export type ChannelDump = z.infer<typeof ChannelDumpSchema>
export type GlobalFilterDump = z.infer<typeof GlobalFilterDumpSchema>
export type PlaylistDump = z.infer<typeof PlaylistDumpSchema>
export type AppDump = z.infer<typeof AppDumpSchema>
