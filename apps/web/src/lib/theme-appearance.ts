import logoSvg from '../../brand/logo.svg?raw'
import {
  AccentColorSchema,
  DEFAULT_THEME_PALETTE,
  isThemePalette,
  type ThemePalette,
} from '@shared/schemas/settings.schema'
import type { CustomAccent, PaletteSurfaces } from '@/lib/accent-color'
import { isHexColor } from '@/lib/color-contrast'
import { getStorageItem, setStorageItem } from '@/lib/safe-storage'
import type { Theme } from '@/stores/theme-store'

export const APPEARANCE_KEY = 'rsstube_appearance'

const SURFACE_TOKENS = ['--bg-primary', '--bg-secondary', '--bg-tertiary', '--bg-elevated']
const TILE_FILL = /(<rect id="tile"[^>]*\bfill=")[^"]*/

export interface CachedAppearance {
  palette: ThemePalette
  accentColor: string | null
  customAccent: CustomAccent | null
  logoTile: string | null
}

function isAccentPair(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false
  const { accent, onAccent } = value as Record<string, unknown>
  return typeof accent === 'string' && isHexColor(accent) && typeof onAccent === 'string'
}

function isCustomAccent(value: unknown): value is CustomAccent {
  if (typeof value !== 'object' || value === null) return false
  const { source, dark, light, logoTile } = value as Record<string, unknown>
  return (
    typeof source === 'string' &&
    typeof logoTile === 'string' &&
    isHexColor(logoTile) &&
    isAccentPair(dark) &&
    isAccentPair(light)
  )
}

export function readCachedAppearance(): CachedAppearance {
  const fallback: CachedAppearance = {
    palette: DEFAULT_THEME_PALETTE,
    accentColor: null,
    customAccent: null,
    logoTile: null,
  }
  const stored = getStorageItem(APPEARANCE_KEY)
  if (stored === null) return fallback

  try {
    const parsed = JSON.parse(stored) as Record<string, unknown>
    const accentColor = AccentColorSchema.safeParse(parsed.accentColor).data ?? null
    const customAccent =
      isCustomAccent(parsed.customAccent) && parsed.customAccent.source === accentColor
        ? parsed.customAccent
        : null
    return {
      palette: isThemePalette(parsed.palette) ? parsed.palette : DEFAULT_THEME_PALETTE,
      accentColor,
      customAccent,
      logoTile:
        typeof parsed.logoTile === 'string' && isHexColor(parsed.logoTile) ? parsed.logoTile : null,
    }
  } catch {
    return fallback
  }
}

export function writeCachedAppearance(appearance: CachedAppearance): void {
  setStorageItem(APPEARANCE_KEY, JSON.stringify(appearance))
}

export function readPaletteSurfaces(palette: ThemePalette): PaletteSurfaces | null {
  const probe = document.createElement('div')
  probe.hidden = true
  probe.dataset.palette = palette
  document.body.append(probe)

  try {
    const read = (mode: Theme) => {
      probe.dataset.theme = mode
      const style = getComputedStyle(probe)
      return SURFACE_TOKENS.map((token) => style.getPropertyValue(token).trim())
    }
    const surfaces = { dark: read('dark'), light: read('light') }
    return [...surfaces.dark, ...surfaces.light].every(isHexColor) ? surfaces : null
  } finally {
    probe.remove()
  }
}

export function applyPalette(
  mode: Theme,
  palette: ThemePalette,
  customAccent: CustomAccent | null,
): void {
  const root = document.documentElement
  root.setAttribute('data-theme', mode)
  root.setAttribute('data-palette', palette)

  const tokens: Record<string, string | undefined> = {
    '--accent': customAccent?.[mode].accent,
    '--on-accent': customAccent?.[mode].onAccent,
    '--logo-tile': customAccent?.logoTile,
  }
  for (const [token, value] of Object.entries(tokens)) {
    if (value) root.style.setProperty(token, value)
    else root.style.removeProperty(token)
  }
}

export function readLogoTile(): string | null {
  const value = getComputedStyle(document.documentElement).getPropertyValue('--logo-tile').trim()
  return isHexColor(value) ? value : null
}

export function faviconHref(logoTile: string): string {
  return `data:image/svg+xml,${encodeURIComponent(logoSvg.replace(TILE_FILL, `$1${logoTile}`))}`
}

export function applyBrandColor(logoTile: string | null): void {
  if (!logoTile) return
  document
    .querySelector<HTMLLinkElement>('link[rel="icon"][type="image/svg+xml"]')
    ?.setAttribute('href', faviconHref(logoTile))
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', logoTile)
}
