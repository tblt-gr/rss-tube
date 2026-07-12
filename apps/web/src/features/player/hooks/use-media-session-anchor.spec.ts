import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Video } from '@shared/schemas/video.schema'
import { usePlayerStore } from '@/stores/player-store'
import { useMediaSessionAnchor } from '@/features/player/hooks/use-media-session-anchor'

const makeVideo = (id: number): Video => ({
  id,
  youtubeId: `yt${id}`,
  channelId: 1,
  channelName: `Channel ${id}`,
  channelYoutubeUrl: null,
  channelYoutubeId: null,
  channelAvatarUrl: null,
  title: `Video ${id}`,
  description: null,
  thumbnailUrl: null,
  publishedAt: new Date().toISOString(),
  duration: null,
  isHidden: false,
  isShort: false,
  isLive: false,
  savedPosition: null,
  viewCount: null,
  watchedAt: null,
  createdAt: new Date().toISOString(),
  isLiked: false,
})

const play = vi.fn(() => Promise.resolve())
const pause = vi.fn()

class MockAudio {
  loop = false
  preload = ''
  src: string
  constructor(src: string) {
    this.src = src
  }
  play = play
  pause = pause
}

let originalAudio: typeof Audio | undefined

describe('useMediaSessionAnchor', () => {
  beforeEach(() => {
    originalAudio = globalThis.Audio
    ;(globalThis as unknown as { Audio: unknown }).Audio = MockAudio
    usePlayerStore.setState({ currentVideo: null })
    play.mockClear()
    pause.mockClear()
  })

  afterEach(() => {
    ;(globalThis as unknown as { Audio: unknown }).Audio = originalAudio
    usePlayerStore.setState({ currentVideo: null })
  })

  it('does not create or play audio when there is no video', () => {
    renderHook(() => useMediaSessionAnchor())
    expect(play).not.toHaveBeenCalled()
  })

  it('plays a looping silent anchor while a video is active', () => {
    usePlayerStore.setState({ currentVideo: makeVideo(1) })
    renderHook(() => useMediaSessionAnchor())
    expect(play).toHaveBeenCalledTimes(1)
  })

  it('pauses the anchor when the video is closed', () => {
    usePlayerStore.setState({ currentVideo: makeVideo(1) })
    const { rerender } = renderHook(() => useMediaSessionAnchor())

    act(() => usePlayerStore.setState({ currentVideo: null }))
    rerender()

    expect(pause).toHaveBeenCalled()
  })

  it('pauses the anchor on unmount', () => {
    usePlayerStore.setState({ currentVideo: makeVideo(1) })
    const { unmount } = renderHook(() => useMediaSessionAnchor())

    unmount()

    expect(pause).toHaveBeenCalled()
  })
})
