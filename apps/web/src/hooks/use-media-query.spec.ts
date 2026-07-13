import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useMediaQuery } from './use-media-query'

function mockMatchMedia(matching: string[]) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: matching.includes(query),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('useMediaQuery', () => {
  it('reports whether the query matches on mount', () => {
    mockMatchMedia(['(min-width: 900px)'])

    const { result } = renderHook(() => useMediaQuery('(min-width: 900px)'))

    expect(result.current).toBe(true)
  })

  it('re-evaluates when the query changes instead of keeping the previous result', () => {
    mockMatchMedia(['(min-width: 900px)'])

    const { result, rerender } = renderHook(({ query }) => useMediaQuery(query), {
      initialProps: { query: '(min-width: 900px)' },
    })
    expect(result.current).toBe(true)

    rerender({ query: '(min-width: 2000px)' })

    expect(result.current).toBe(false)
  })
})
