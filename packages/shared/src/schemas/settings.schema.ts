import { z } from 'zod'

export const SettingsSchema = z.object({
  refreshIntervalMinutes: z.number().int().min(5).max(1440),
  feedPeriodDays: z.number().int().min(1).max(365),
  hideWatchedGlobal: z.boolean(),
  hideShortsGlobal: z.boolean(),
  hideLiveGlobal: z.boolean(),
  videosPerPage: z.number().int().min(1).max(200),
  defaultPlaybackSpeed: z.number().min(0.25).max(2),
  hideNoDescriptionGlobal: z.boolean(),
  autoDeleteEnabled: z.boolean(),
})

export const UpdateSettingsSchema = SettingsSchema.partial()

export type Settings = z.infer<typeof SettingsSchema>
export type UpdateSettingsDto = z.infer<typeof UpdateSettingsSchema>
