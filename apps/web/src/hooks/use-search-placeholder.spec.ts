import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useSearchStore } from '@/stores/search-store'
import { useSetSearchPlaceholder } from '@/hooks/use-search-placeholder'

describe('useSetSearchPlaceholder', () => {
  beforeEach(() => {
    useSearchStore.setState({ searchQuery: '', searchPlaceholder: null })
  })

  it('sets placeholder in store on mount', () => {
    renderHook(() => useSetSearchPlaceholder('Rechercher dans le feed'))
    expect(useSearchStore.getState().searchPlaceholder).toBe('Rechercher dans le feed')
  })

  it('does not set placeholder when called with undefined', () => {
    renderHook(() => useSetSearchPlaceholder(undefined))
    expect(useSearchStore.getState().searchPlaceholder).toBeNull()
  })

  it('does not set placeholder when called with empty string', () => {
    renderHook(() => useSetSearchPlaceholder(''))
    expect(useSearchStore.getState().searchPlaceholder).toBeNull()
  })

  it('clears placeholder in store on unmount', () => {
    const { unmount } = renderHook(() => useSetSearchPlaceholder('Rechercher dans le feed'))
    expect(useSearchStore.getState().searchPlaceholder).toBe('Rechercher dans le feed')
    unmount()
    expect(useSearchStore.getState().searchPlaceholder).toBeNull()
  })

  it('updates placeholder when value changes', () => {
    const { rerender } = renderHook(({ p }) => useSetSearchPlaceholder(p), {
      initialProps: { p: 'Rechercher dans Playlist A' as string | undefined },
    })
    expect(useSearchStore.getState().searchPlaceholder).toBe('Rechercher dans Playlist A')
    rerender({ p: 'Rechercher dans Playlist B' })
    expect(useSearchStore.getState().searchPlaceholder).toBe('Rechercher dans Playlist B')
  })

  it('does not update when value changes from defined to undefined', () => {
    const { rerender } = renderHook(({ p }) => useSetSearchPlaceholder(p), {
      initialProps: { p: 'Rechercher dans Playlist A' as string | undefined },
    })
    rerender({ p: undefined })
    expect(useSearchStore.getState().searchPlaceholder).toBeNull()
  })
})
