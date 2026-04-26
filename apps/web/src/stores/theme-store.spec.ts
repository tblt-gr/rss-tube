import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { THEME_KEY } from './theme-store'

describe('resolveInitialTheme', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.resetModules()
    document.documentElement.removeAttribute('data-theme')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns dark when localStorage is empty and dark media query matches', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(prefers-color-scheme: dark)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))

    const { resolveInitialTheme } = await import('./theme-store')
    expect(resolveInitialTheme()).toBe('dark')
  })

  it('returns light when localStorage has light', async () => {
    localStorage.setItem(THEME_KEY, 'light')

    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))

    const { resolveInitialTheme } = await import('./theme-store')
    expect(resolveInitialTheme()).toBe('light')
  })

  it('returns dark when localStorage has an invalid value', async () => {
    localStorage.setItem(THEME_KEY, 'system')

    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))

    const { resolveInitialTheme } = await import('./theme-store')
    expect(resolveInitialTheme()).toBe('dark')
  })

  it('returns dark when localStorage throws', async () => {
    vi.stubGlobal('localStorage', {
      getItem: vi.fn(() => { throw new Error('Storage disabled') }),
      setItem: vi.fn(),
      clear: vi.fn(),
      removeItem: vi.fn(),
    })

    const { resolveInitialTheme } = await import('./theme-store')
    expect(resolveInitialTheme()).toBe('dark')
  })
})

describe('useThemeStore', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.resetModules()
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
    document.documentElement.removeAttribute('data-theme')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('setTheme writes DOM attribute and localStorage', async () => {
    const { useThemeStore } = await import('./theme-store')
    useThemeStore.getState().setTheme('light')

    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(localStorage.getItem(THEME_KEY)).toBe('light')
    expect(useThemeStore.getState().theme).toBe('light')
  })

  it('setTheme to dark writes DOM attribute and localStorage', async () => {
    const { useThemeStore } = await import('./theme-store')
    useThemeStore.getState().setTheme('dark')

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(localStorage.getItem(THEME_KEY)).toBe('dark')
    expect(useThemeStore.getState().theme).toBe('dark')
  })
})
