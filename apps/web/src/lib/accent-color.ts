import {
  NON_TEXT_CONTRAST,
  TEXT_CONTRAST,
  adjustLightness,
  normalizeHex,
  readableOn,
} from '@/lib/color-contrast'
import type { Theme } from '@/stores/theme-store'

export const LOGO_GLYPH_COLOR = '#ffffff'

export type PaletteSurfaces = Record<Theme, readonly string[]>

export interface AccentPair {
  accent: string
  onAccent: string
}

export interface CustomAccent {
  source: string
  dark: AccentPair
  light: AccentPair
  logoTile: string
}

const DIRECTION: Record<Theme, 'lighten' | 'darken'> = { dark: 'lighten', light: 'darken' }

export function deriveCustomAccent(color: string, surfaces: PaletteSurfaces): CustomAccent {
  const source = normalizeHex(color)
  const [dark, light] = (['dark', 'light'] as const).map((mode) =>
    adjustLightness(source, surfaces[mode], TEXT_CONTRAST, DIRECTION[mode]),
  )
  const tile = adjustLightness(source, [LOGO_GLYPH_COLOR], NON_TEXT_CONTRAST, 'darken')

  return {
    source,
    dark: { accent: dark, onAccent: readableOn(dark) },
    light: { accent: light, onAccent: readableOn(light) },
    logoTile: tile,
  }
}
