import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { THEME_KEY } from '@/stores/theme-store'
import { APPEARANCE_KEY } from '@/lib/theme-appearance'

const surfaces = {
  dark: ['#131211', '#1d1b19', '#24211f', '#2d2a27'],
  light: ['#faf8f5', '#ffffff', '#f1eee9', '#e8e4de'],
}

vi.mock('@/lib/theme-appearance', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/theme-appearance')>()
  return {
    ...actual,
    readPaletteSurfaces: vi.fn(() => surfaces),
    readLogoTile: vi.fn(
      () => document.documentElement.style.getPropertyValue('--logo-tile') || '#e8590c',
    ),
  }
})

function resetDocument() {
  localStorage.clear()
  const root = document.documentElement
  root.removeAttribute('data-theme')
  root.removeAttribute('data-palette')
  root.removeAttribute('style')
  document.head.innerHTML =
    '<link rel="icon" type="image/svg+xml" href="/favicon.svg" /><meta name="theme-color" content="#e8590c" />'
}

async function loadStore() {
  vi.resetModules()
  return (await import('./theme-store')).useThemeStore
}

describe('resolveInitialTheme', () => {
  beforeEach(() => {
    resetDocument()
    vi.resetModules()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns dark by default when localStorage is empty', async () => {
    const { resolveInitialTheme } = await import('./theme-store')
    expect(resolveInitialTheme()).toBe('dark')
  })

  it('returns light when localStorage has light', async () => {
    localStorage.setItem(THEME_KEY, 'light')
    const { resolveInitialTheme } = await import('./theme-store')
    expect(resolveInitialTheme()).toBe('light')
  })

  it('returns dark when localStorage has an invalid value', async () => {
    localStorage.setItem(THEME_KEY, 'system')
    const { resolveInitialTheme } = await import('./theme-store')
    expect(resolveInitialTheme()).toBe('dark')
  })

  it('returns dark when localStorage throws', async () => {
    vi.stubGlobal('localStorage', {
      getItem: vi.fn(() => {
        throw new Error('Storage disabled')
      }),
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
    resetDocument()
  })

  it('setTheme writes DOM attribute and localStorage', async () => {
    const useThemeStore = await loadStore()
    useThemeStore.getState().setTheme('light')

    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(localStorage.getItem(THEME_KEY)).toBe('light')
    expect(useThemeStore.getState().theme).toBe('light')
  })

  it('applies the Ember palette by default', async () => {
    const useThemeStore = await loadStore()

    expect(useThemeStore.getState().palette).toBe('ember')
    expect(document.documentElement.getAttribute('data-palette')).toBe('ember')
  })

  it('applies a palette immediately and caches it', async () => {
    const useThemeStore = await loadStore()
    useThemeStore.getState().setAppearance({ palette: 'tide' })

    expect(document.documentElement.getAttribute('data-palette')).toBe('tide')
    expect(JSON.parse(localStorage.getItem(APPEARANCE_KEY) ?? '{}')).toMatchObject({
      palette: 'tide',
      accentColor: null,
    })
  })

  it('overrides the accent tokens with the derived custom accent for the current mode', async () => {
    const useThemeStore = await loadStore()
    useThemeStore.getState().setAppearance({ accentColor: '#1a237e' })
    const { customAccent } = useThemeStore.getState()
    const rootStyle = document.documentElement.style

    expect(customAccent?.source).toBe('#1a237e')
    expect(rootStyle.getPropertyValue('--accent')).toBe(customAccent?.dark.accent)
    expect(rootStyle.getPropertyValue('--on-accent')).toBe(customAccent?.dark.onAccent)

    useThemeStore.getState().setTheme('light')

    expect(rootStyle.getPropertyValue('--accent')).toBe(customAccent?.light.accent)
  })

  it('recolours the favicon and the browser UI colour from the logo tile', async () => {
    const useThemeStore = await loadStore()
    useThemeStore.getState().setAppearance({ accentColor: '#1a237e' })
    const { logoTile } = useThemeStore.getState().customAccent!

    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      logoTile,
    )
    expect(document.querySelector('link[rel="icon"]')?.getAttribute('href')).toContain(
      encodeURIComponent(logoTile),
    )
  })

  it('removes the overrides when the custom accent is cleared', async () => {
    const useThemeStore = await loadStore()
    useThemeStore.getState().setAppearance({ accentColor: '#1a237e' })
    useThemeStore.getState().setAppearance({ accentColor: null })

    expect(document.documentElement.style.getPropertyValue('--accent')).toBe('')
    expect(useThemeStore.getState().customAccent).toBeNull()
  })

  it('restores the cached appearance before anything renders', async () => {
    const first = await loadStore()
    first.getState().setAppearance({ palette: 'ink', accentColor: '#00897b' })
    const cachedAccent = first.getState().customAccent
    document.documentElement.removeAttribute('data-palette')
    document.documentElement.removeAttribute('style')

    const restored = await loadStore()

    expect(restored.getState()).toMatchObject({ palette: 'ink', accentColor: '#00897b' })
    expect(document.documentElement.getAttribute('data-palette')).toBe('ink')
    expect(document.documentElement.style.getPropertyValue('--accent')).toBe(
      cachedAccent?.dark.accent,
    )
  })

  it('ignores a corrupted cache', async () => {
    localStorage.setItem(APPEARANCE_KEY, '{not json')
    const useThemeStore = await loadStore()

    expect(useThemeStore.getState()).toMatchObject({ palette: 'ember', accentColor: null })
  })

  it('applies the server settings once, until a new sync is allowed', async () => {
    const useThemeStore = await loadStore()
    const { syncFromSettings, allowSettingsSync } = useThemeStore.getState()

    syncFromSettings({ palette: 'classic', accentColor: null })
    syncFromSettings({ palette: 'tide', accentColor: null })
    expect(useThemeStore.getState().palette).toBe('classic')

    allowSettingsSync()
    syncFromSettings({ palette: 'tide', accentColor: null })
    expect(useThemeStore.getState().palette).toBe('tide')
  })
})
