import { describe, it, expect, beforeEach } from 'vitest'
import { act } from '@testing-library/react'
import { useSearchStore } from '@/stores/search-store'

describe('useSearchStore', () => {
  beforeEach(() => {
    useSearchStore.setState({ searchQuery: '', searchPlaceholder: null })
  })

  it('initializes with null searchPlaceholder', () => {
    expect(useSearchStore.getState().searchPlaceholder).toBeNull()
  })

  it('setSearchPlaceholder updates placeholder', () => {
    act(() => {
      useSearchStore.getState().setSearchPlaceholder('Rechercher dans le feed')
    })
    expect(useSearchStore.getState().searchPlaceholder).toBe(
      'Rechercher dans le feed'
    )
  })

  it('setSearchPlaceholder accepts null', () => {
    act(() => {
      useSearchStore.getState().setSearchPlaceholder('some placeholder')
    })
    act(() => {
      useSearchStore.getState().setSearchPlaceholder(null)
    })
    expect(useSearchStore.getState().searchPlaceholder).toBeNull()
  })

  it('reset clears searchQuery and preserves searchPlaceholder', () => {
    act(() => {
      useSearchStore.getState().setSearchQuery('hello')
      useSearchStore.getState().setSearchPlaceholder('Rechercher dans le feed')
    })
    act(() => {
      useSearchStore.getState().reset()
    })
    expect(useSearchStore.getState().searchQuery).toBe('')
    expect(useSearchStore.getState().searchPlaceholder).toBe('Rechercher dans le feed')
  })
})
