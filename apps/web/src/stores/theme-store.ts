import { create } from 'zustand'
import { getStorageItem, setStorageItem } from '@/lib/safe-storage'

export type Theme = 'dark' | 'light'

export const THEME_KEY = 'rsstube_theme'

export function resolveInitialTheme(): Theme {
  const stored = getStorageItem(THEME_KEY)
  if (stored === 'light' || stored === 'dark') return stored
  return 'dark'
}

export function applyTheme(theme: Theme) {
  document.documentElement.setAttribute('data-theme', theme)
  setStorageItem(THEME_KEY, theme)
}

const initialTheme = resolveInitialTheme()
document.documentElement.setAttribute('data-theme', initialTheme)

interface ThemeStore {
  theme: Theme
  setTheme: (theme: Theme) => void
}

export const useThemeStore = create<ThemeStore>((set) => ({
  theme: initialTheme,
  setTheme: (theme) => {
    applyTheme(theme)
    set({ theme })
  },
}))
