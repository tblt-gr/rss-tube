import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { usePlayerStore } from '@/stores/player-store'
import { useCurrentPlayback } from '@/features/player/hooks/use-current-playback'

describe('useCurrentPlayback', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    usePlayerStore.getState().setGetCurrentTime(() => 0)
  })

  afterEach(() => {
    usePlayerStore.getState().setGetCurrentTime(null)
    vi.useRealTimers()
  })

  it('returns null when no video id is provided', () => {
    const { result } = renderHook(() => useCurrentPlayback(null))
    expect(result.current).toBeNull()
  })

  it('reports the current playback position immediately on mount', () => {
    usePlayerStore.getState().setGetCurrentTime(() => 12.7)
    const { result } = renderHook(() => useCurrentPlayback(5))
    expect(result.current).toEqual({ videoId: 5, seconds: 12 })
  })

  it('refreshes the position every 500ms', () => {
    let time = 3
    usePlayerStore.getState().setGetCurrentTime(() => time)
    const { result } = renderHook(() => useCurrentPlayback(5))

    expect(result.current).toEqual({ videoId: 5, seconds: 3 })

    time = 8.9
    act(() => vi.advanceTimersByTime(500))
    expect(result.current).toEqual({ videoId: 5, seconds: 8 })
  })

  it('clamps a negative position to zero', () => {
    usePlayerStore.getState().setGetCurrentTime(() => -4)
    const { result } = renderHook(() => useCurrentPlayback(5))
    expect(result.current).toEqual({ videoId: 5, seconds: 0 })
  })

  it('resets to null when the video id becomes null', () => {
    usePlayerStore.getState().setGetCurrentTime(() => 10)
    const { result, rerender } = renderHook(({ id }) => useCurrentPlayback(id), {
      initialProps: { id: 5 as number | null },
    })
    expect(result.current).toEqual({ videoId: 5, seconds: 10 })

    rerender({ id: null })
    expect(result.current).toBeNull()
  })

  it('stops polling after unmount', () => {
    const getCurrentTime = vi.fn(() => 1)
    usePlayerStore.getState().setGetCurrentTime(getCurrentTime)
    const { unmount } = renderHook(() => useCurrentPlayback(5))

    const callsAtUnmount = getCurrentTime.mock.calls.length
    unmount()
    act(() => vi.advanceTimersByTime(2000))
    expect(getCurrentTime).toHaveBeenCalledTimes(callsAtUnmount)
  })
})
