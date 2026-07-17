import { z } from 'zod'

export const SettingsSchema = z.object({
  refreshIntervalMinutes: z.number().int().min(5).max(1440),
  feedPeriodDays: z.number().int().min(1).max(365),
  hideWatchedGlobal: z.boolean(),
  feedColumns: z.number().int().min(1).max(8),
  defaultPlaybackSpeed: z.number().min(0.25).max(2),
  hideNoDescriptionGlobal: z.boolean(),
  autoDeleteEnabled: z.boolean(),
  skipShortsOnImport: z.boolean(),
})

export const UpdateSettingsSchema = SettingsSchema.partial()

export const SettingsResponseSchema = SettingsSchema.extend({
  googleApiKeyConfigured: z.boolean(),
})

export type Settings = z.infer<typeof SettingsResponseSchema>
export type SettingsExport = z.infer<typeof SettingsSchema>
export type UpdateSettingsDto = z.infer<typeof UpdateSettingsSchema>
