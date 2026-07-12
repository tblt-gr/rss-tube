import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Video } from '@shared/schemas/video.schema'
import { usePlayerStore } from '@/stores/player-store'
import { useMediaSession } from '@/features/player/hooks/use-media-session'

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
  thumbnailUrl: `https://img.example/${id}.jpg`,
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

class MockMediaMetadata {
  title: string
  artist: string
  artwork: MediaImage[]
  constructor(init: MediaMetadataInit = {}) {
    this.title = init.title ?? ''
    this.artist = init.artist ?? ''
    this.artwork = (init.artwork ?? []) as MediaImage[]
  }
}

type Handlers = Partial<Record<MediaSessionAction, MediaSessionActionHandler | null>>

let handlers: Handlers
let mediaSession: MediaSession
let setActionHandler: ReturnType<typeof vi.fn>

function installMediaSession() {
  handlers = {}
  setActionHandler = vi.fn((action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
    handlers[action] = handler
  })
  mediaSession = {
    metadata: null,
    playbackState: 'none',
    setActionHandler,
  } as unknown as MediaSession
  Object.defineProperty(navigator, 'mediaSession', {
    configurable: true,
    value: mediaSession,
  })
  ;(globalThis as unknown as { MediaMetadata: typeof MediaMetadata }).MediaMetadata =
    MockMediaMetadata as unknown as typeof MediaMetadata
}

function uninstallMediaSession() {
  delete (navigator as unknown as { mediaSession?: MediaSession }).mediaSession
  delete (globalThis as unknown as { MediaMetadata?: typeof MediaMetadata }).MediaMetadata
}

describe('useMediaSession', () => {
  beforeEach(() => {
    installMediaSession()
    usePlayerStore.setState({ currentVideo: null, isPlaying: false })
    usePlayerStore.getState().setTogglePlayback(null)
    usePlayerStore.getState().setSeekTo(null)
    usePlayerStore.getState().setGetCurrentTime(null)
    usePlayerStore.getState().setGetDuration(null)
  })

  afterEach(() => {
    uninstallMediaSession()
    usePlayerStore.getState().setTogglePlayback(null)
    usePlayerStore.getState().setSeekTo(null)
    usePlayerStore.getState().setGetCurrentTime(null)
    usePlayerStore.getState().setGetDuration(null)
    vi.restoreAllMocks()
  })

  it('registers action handlers when a video is playing', () => {
    usePlayerStore.setState({ currentVideo: makeVideo(1) })
    renderHook(() => useMediaSession())

    expect(handlers.play).toBeTypeOf('function')
    expect(handlers.pause).toBeTypeOf('function')
    expect(handlers.nexttrack).toBeTypeOf('function')
    expect(handlers.previoustrack).toBeTypeOf('function')
    expect(handlers.seekforward).toBeTypeOf('function')
    expect(handlers.seekbackward).toBeTypeOf('function')
  })

  it('does not register handlers when there is no current video', () => {
    renderHook(() => useMediaSession())
    expect(setActionHandler).not.toHaveBeenCalled()
    expect(mediaSession.playbackState).toBe('none')
    expect(mediaSession.metadata).toBeNull()
  })

  it('play and pause handlers toggle playback', () => {
    const toggle = vi.fn()
    usePlayerStore.getState().setTogglePlayback(toggle)
    usePlayerStore.setState({ currentVideo: makeVideo(1) })
    renderHook(() => useMediaSession())

    act(() => handlers.play?.({ action: 'play' }))
    act(() => handlers.pause?.({ action: 'pause' }))
    expect(toggle).toHaveBeenCalledTimes(2)
  })

  it('nexttrack and previoustrack call the queue navigation actions', () => {
    const state = usePlayerStore.getState()
    const playNext = vi.spyOn(state, 'playNext')
    const playPrev = vi.spyOn(state, 'playPrev')
    usePlayerStore.setState({ currentVideo: makeVideo(1) })
    renderHook(() => useMediaSession())

    act(() => handlers.nexttrack?.({ action: 'nexttrack' }))
    act(() => handlers.previoustrack?.({ action: 'previoustrack' }))
    expect(playNext).toHaveBeenCalledTimes(1)
    expect(playPrev).toHaveBeenCalledTimes(1)
  })

  it('seekforward seeks by the provided offset', () => {
    const seekTo = vi.fn()
    usePlayerStore.getState().setSeekTo(seekTo)
    usePlayerStore.getState().setGetCurrentTime(() => 30)
    usePlayerStore.setState({ currentVideo: makeVideo(1) })
    renderHook(() => useMediaSession())

    act(() => handlers.seekforward?.({ action: 'seekforward', seekOffset: 5 }))
    expect(seekTo).toHaveBeenCalledWith(35)
  })

  it('seekforward falls back to a 10s offset', () => {
    const seekTo = vi.fn()
    usePlayerStore.getState().setSeekTo(seekTo)
    usePlayerStore.getState().setGetCurrentTime(() => 30)
    usePlayerStore.setState({ currentVideo: makeVideo(1) })
    renderHook(() => useMediaSession())

    act(() => handlers.seekforward?.({ action: 'seekforward' }))
    expect(seekTo).toHaveBeenCalledWith(40)
  })

  it('seekforward clamps to the video duration', () => {
    const seekTo = vi.fn()
    usePlayerStore.getState().setSeekTo(seekTo)
    usePlayerStore.getState().setGetCurrentTime(() => 55)
    usePlayerStore.getState().setGetDuration(() => 60)
    usePlayerStore.setState({ currentVideo: makeVideo(1) })
    renderHook(() => useMediaSession())

    act(() => handlers.seekforward?.({ action: 'seekforward' }))
    expect(seekTo).toHaveBeenCalledWith(60)
  })

  it('seekbackward clamps to zero', () => {
    const seekTo = vi.fn()
    usePlayerStore.getState().setSeekTo(seekTo)
    usePlayerStore.getState().setGetCurrentTime(() => 4)
    usePlayerStore.setState({ currentVideo: makeVideo(1) })
    renderHook(() => useMediaSession())

    act(() => handlers.seekbackward?.({ action: 'seekbackward' }))
    expect(seekTo).toHaveBeenCalledWith(0)
  })

  it('sets metadata from the current video', () => {
    usePlayerStore.setState({ currentVideo: makeVideo(7) })
    renderHook(() => useMediaSession())

    expect(mediaSession.metadata).toBeInstanceOf(MockMediaMetadata)
    expect(mediaSession.metadata?.title).toBe('Video 7')
    expect(mediaSession.metadata?.artist).toBe('Channel 7')
    expect(mediaSession.metadata?.artwork?.[0]?.src).toBe('https://img.example/7.jpg')
  })

  it('keeps playbackState in sync with isPlaying', () => {
    usePlayerStore.setState({ currentVideo: makeVideo(1), isPlaying: true })
    const { rerender } = renderHook(() => useMediaSession())
    expect(mediaSession.playbackState).toBe('playing')

    act(() => usePlayerStore.setState({ isPlaying: false }))
    rerender()
    expect(mediaSession.playbackState).toBe('paused')
  })

  it('clears handlers, metadata and playbackState when the video is closed', () => {
    usePlayerStore.setState({ currentVideo: makeVideo(1), isPlaying: true })
    const { rerender } = renderHook(() => useMediaSession())

    act(() => usePlayerStore.setState({ currentVideo: null, isPlaying: false }))
    rerender()

    expect(handlers.play).toBeNull()
    expect(handlers.seekforward).toBeNull()
    expect(mediaSession.metadata).toBeNull()
    expect(mediaSession.playbackState).toBe('none')
  })

  it('clears handlers and metadata on unmount', () => {
    usePlayerStore.setState({ currentVideo: makeVideo(1), isPlaying: true })
    const { unmount } = renderHook(() => useMediaSession())

    unmount()

    expect(handlers.play).toBeNull()
    expect(handlers.nexttrack).toBeNull()
    expect(mediaSession.metadata).toBeNull()
    expect(mediaSession.playbackState).toBe('none')
  })

  it('is a no-op when the Media Session API is unsupported', () => {
    uninstallMediaSession()
    usePlayerStore.setState({ currentVideo: makeVideo(1) })
    expect(() => renderHook(() => useMediaSession())).not.toThrow()
  })
})