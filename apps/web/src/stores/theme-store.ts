import { create } from 'zustand'
import type { ThemePalette } from '@shared/schemas/settings.schema'
import { deriveCustomAccent, type CustomAccent } from '@/lib/accent-color'
import { getStorageItem, setStorageItem } from '@/lib/safe-storage'
import {
  applyBrandColor,
  applyPalette,
  readCachedAppearance,
  readLogoTile,
  readPaletteSurfaces,
  writeCachedAppearance,
} from '@/lib/theme-appearance'

export type Theme = 'dark' | 'light'

export const THEME_KEY = 'rsstube_theme'

export interface Appearance {
  palette: ThemePalette
  accentColor: string | null
}

export function resolveInitialTheme(): Theme {
  const stored = getStorageItem(THEME_KEY)
  if (stored === 'light' || stored === 'dark') return stored
  return 'dark'
}

const initialTheme = resolveInitialTheme()
const cachedAppearance = readCachedAppearance()
applyPalette(initialTheme, cachedAppearance.palette, cachedAppearance.customAccent)
applyBrandColor(cachedAppearance.logoTile)

let settingsSyncPending = true

interface ThemeStore extends Appearance {
  theme: Theme
  customAccent: CustomAccent | null
  setTheme: (theme: Theme) => void
  setAppearance: (appearance: Partial<Appearance>) => void
  syncFromSettings: (appearance: Appearance) => void
  allowSettingsSync: () => void
}

export const useThemeStore = create<ThemeStore>((set, get) => ({
  theme: initialTheme,
  palette: cachedAppearance.palette,
  accentColor: cachedAppearance.accentColor,
  customAccent: cachedAppearance.customAccent,
  setTheme: (theme) => {
    const { palette, customAccent } = get()
    applyPalette(theme, palette, customAccent)
    setStorageItem(THEME_KEY, theme)
    set({ theme })
  },
  setAppearance: (appearance) => {
    const state = get()
    const palette = appearance.palette ?? state.palette
    const accentColor =
      appearance.accentColor === undefined ? state.accentColor : appearance.accentColor
    const surfaces = accentColor ? readPaletteSurfaces(palette) : null
    const customAccent = accentColor && surfaces ? deriveCustomAccent(accentColor, surfaces) : null

    applyPalette(state.theme, palette, customAccent)
    const logoTile = readLogoTile() ?? customAccent?.logoTile ?? null
    applyBrandColor(logoTile)
    writeCachedAppearance({ palette, accentColor, customAccent, logoTile })
    set({ palette, accentColor, customAccent })
  },
  syncFromSettings: (appearance) => {
    if (!settingsSyncPending) return
    settingsSyncPending = false
    get().setAppearance(appearance)
  },
  allowSettingsSync: () => {
    settingsSyncPending = true
  },
}))
