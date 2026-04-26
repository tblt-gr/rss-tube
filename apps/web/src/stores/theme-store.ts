import { create } from 'zustand'

export type Theme = 'dark' | 'light'

export const THEME_KEY = 'rsstube_theme'

export function resolveInitialTheme(): Theme {
  const stored = localStorage.getItem(THEME_KEY)
  if (stored === 'light' || stored === 'dark') return stored
  try {
    if (window.matchMedia('(prefers-color-scheme: light)').matches) return 'light'
  } catch {
    return 'dark'
  }
  return 'dark'
}

export function applyTheme(theme: Theme) {
  document.documentElement.setAttribute('data-theme', theme)
  localStorage.setItem(THEME_KEY, theme)
}

document.documentElement.setAttribute('data-theme', resolveInitialTheme())

interface ThemeStore {
  theme: Theme
  setTheme: (theme: Theme) => void
}

export const useThemeStore = create<ThemeStore>((set) => ({
  theme: resolveInitialTheme(),
  setTheme: (theme) => {
    applyTheme(theme)
    set({ theme })
  },
}))
