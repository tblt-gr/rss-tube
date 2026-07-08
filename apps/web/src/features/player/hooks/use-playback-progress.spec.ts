import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MutableRefObject } from 'react'
import type { Video } from '@shared/schemas/video.schema'
import { usePlayerStore } from '@/stores/player-store'
import { usePlaybackProgress } from '@/features/player/hooks/use-playback-progress'

const makeVideo = (id: number, duration: number | null): Video =>
  ({ id, duration }) as unknown as Video

function setup(overrides: {
  isPlaying?: boolean
  currentVideoId?: number | null
  watchedDurationRef?: MutableRefObject<number>
  activeSessionIdRef?: MutableRefObject<number | null>
}) {
  const savePosition = vi.fn()
  const updateVideoPosition = vi.fn()
  const heartbeatSession = vi.fn()
  const watchedDurationRef = overrides.watchedDurationRef ?? { current: 0 }
  const activeSessionIdRef = overrides.activeSessionIdRef ?? { current: null }

  const view = renderHook(() =>
    usePlaybackProgress({
      isPlaying: overrides.isPlaying ?? true,
      currentVideoId: 'currentVideoId' in overrides ? (overrides.currentVideoId ?? null) : 5,
      savePosition,
      updateVideoPosition,
      heartbeatSession,
      watchedDurationRef,
      activeSessionIdRef,
    }),
  )

  return { view, savePosition, updateVideoPosition, heartbeatSession, watchedDurationRef }
}

describe('usePlaybackProgress', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    usePlayerStore.setState({ currentVideo: makeVideo(5, null) })
    usePlayerStore.getState().setGetCurrentTime(() => 0)
    usePlayerStore.getState().setGetDuration(() => 0)
  })

  afterEach(() => {
    usePlayerStore.getState().setGetCurrentTime(null)
    usePlayerStore.getState().setGetDuration(null)
    usePlayerStore.setState({ currentVideo: null })
    vi.useRealTimers()
  })

  it('does nothing while playback is paused', () => {
    usePlayerStore.getState().setGetCurrentTime(() => 42)
    const { savePosition, updateVideoPosition } = setup({ isPlaying: false })

    act(() => vi.advanceTimersByTime(5000))

    expect(savePosition).not.toHaveBeenCalled()
    expect(updateVideoPosition).not.toHaveBeenCalled()
  })

  it('does nothing when there is no current video id', () => {
    usePlayerStore.getState().setGetCurrentTime(() => 42)
    const { savePosition } = setup({ currentVideoId: null })

    act(() => vi.advanceTimersByTime(5000))

    expect(savePosition).not.toHaveBeenCalled()
  })

  it('persists the floored position every 5 seconds', () => {
    usePlayerStore.getState().setGetCurrentTime(() => 42.6)
    usePlayerStore.setState({ currentVideo: makeVideo(5, 100) })
    const { savePosition, updateVideoPosition } = setup({})

    act(() => vi.advanceTimersByTime(5000))

    expect(savePosition).toHaveBeenCalledWith(42)
    expect(updateVideoPosition).toHaveBeenCalledWith({ videoId: 5, position: 42, duration: 100 })
  })

  it('prefers the live player duration over the stored one', () => {
    usePlayerStore.getState().setGetCurrentTime(() => 10)
    usePlayerStore.getState().setGetDuration(() => 120.9)
    usePlayerStore.setState({ currentVideo: makeVideo(5, 100) })
    const { updateVideoPosition } = setup({})

    act(() => vi.advanceTimersByTime(5000))

    expect(updateVideoPosition).toHaveBeenCalledWith({ videoId: 5, position: 10, duration: 120 })
  })

  it('sends an undefined duration when neither source is known', () => {
    usePlayerStore.getState().setGetCurrentTime(() => 10)
    usePlayerStore.setState({ currentVideo: makeVideo(5, null) })
    const { updateVideoPosition } = setup({})

    act(() => vi.advanceTimersByTime(5000))

    expect(updateVideoPosition).toHaveBeenCalledWith({
      videoId: 5,
      position: 10,
      duration: undefined,
    })
  })

  it('skips persistence when position is zero but still advances watched duration', () => {
    usePlayerStore.getState().setGetCurrentTime(() => 0)
    const watchedDurationRef = { current: 0 }
    const { savePosition, updateVideoPosition } = setup({ watchedDurationRef })

    act(() => vi.advanceTimersByTime(5000))

    expect(savePosition).not.toHaveBeenCalled()
    expect(updateVideoPosition).not.toHaveBeenCalled()
    expect(watchedDurationRef.current).toBe(5)
  })

  it('accumulates watched duration by 5 on each tick', () => {
    usePlayerStore.getState().setGetCurrentTime(() => 30)
    const watchedDurationRef = { current: 0 }
    setup({ watchedDurationRef })

    act(() => vi.advanceTimersByTime(10000))

    expect(watchedDurationRef.current).toBe(10)
  })

  it('sends a heartbeat only when a session is active', () => {
    usePlayerStore.getState().setGetCurrentTime(() => 30)
    const { heartbeatSession } = setup({
      watchedDurationRef: { current: 0 },
      activeSessionIdRef: { current: null },
    })

    act(() => vi.advanceTimersByTime(5000))
    expect(heartbeatSession).not.toHaveBeenCalled()
  })

  it('reports session id, clamped position and watched duration in the heartbeat', () => {
    usePlayerStore.getState().setGetCurrentTime(() => 30.8)
    const { heartbeatSession } = setup({
      watchedDurationRef: { current: 0 },
      activeSessionIdRef: { current: 9 },
    })

    act(() => vi.advanceTimersByTime(5000))

    expect(heartbeatSession).toHaveBeenCalledWith(
      { sessionId: 9, position: 30, watchedDuration: 5 },
      expect.objectContaining({ onError: expect.any(Function) }),
    )
  })

  it('stops the interval after unmount', () => {
    usePlayerStore.getState().setGetCurrentTime(() => 30)
    const { view, savePosition } = setup({})

    view.unmount()
    act(() => vi.advanceTimersByTime(10000))

    expect(savePosition).not.toHaveBeenCalled()
  })
})
