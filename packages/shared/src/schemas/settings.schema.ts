import { z } from 'zod'

export const THEME_PALETTES = ['ember', 'tide', 'ink', 'classic'] as const
export const DEFAULT_THEME_PALETTE = 'ember'

export const ThemePaletteSchema = z.enum(THEME_PALETTES)
export const AccentColorSchema = z.string().regex(/^#[0-9a-f]{6}$/)

export const SettingsSchema = z.object({
  refreshIntervalMinutes: z.number().int().min(5).max(1440),
  feedPeriodDays: z.number().int().min(1).max(365),
  hideWatchedGlobal: z.boolean(),
  feedColumns: z.number().int().min(1).max(8),
  defaultPlaybackSpeed: z.number().min(0.25).max(2),
  hideNoDescriptionGlobal: z.boolean(),
  autoDeleteEnabled: z.boolean(),
  skipShortsOnImport: z.boolean(),
  themePalette: ThemePaletteSchema,
  accentColor: AccentColorSchema.nullable(),
})

export const UpdateSettingsSchema = SettingsSchema.partial()

export const SettingsResponseSchema = SettingsSchema.extend({
  googleApiKeyConfigured: z.boolean(),
})

export type ThemePalette = z.infer<typeof ThemePaletteSchema>
export type Settings = z.infer<typeof SettingsResponseSchema>
export type SettingsExport = z.infer<typeof SettingsSchema>
export type UpdateSettingsDto = z.infer<typeof UpdateSettingsSchema>

export function isThemePalette(value: unknown): value is ThemePalette {
  return ThemePaletteSchema.safeParse(value).success
}
