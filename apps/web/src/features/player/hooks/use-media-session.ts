import { useEffect } from 'react'
import { usePlayerStore } from '@/stores/player-store'

const DEFAULT_SEEK_OFFSET = 10

function isMediaSessionSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    'mediaSession' in navigator &&
    typeof MediaMetadata !== 'undefined'
  )
}

export function useMediaSession() {
  const currentVideo = usePlayerStore((s) => s.currentVideo)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const hasVideo = currentVideo != null

  useEffect(() => {
    if (!isMediaSessionSupported() || !hasVideo) return
    const { mediaSession } = navigator

    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ['play', () => usePlayerStore.getState().togglePlayback()],
      ['pause', () => usePlayerStore.getState().togglePlayback()],
      ['nexttrack', () => usePlayerStore.getState().playNext()],
      ['previoustrack', () => usePlayerStore.getState().playPrev()],
      [
        'seekforward',
        (details) => {
          const offset = details.seekOffset ?? DEFAULT_SEEK_OFFSET
          const { getCurrentTime, seekTo } = usePlayerStore.getState()
          seekTo(getCurrentTime() + offset)
        },
      ],
      [
        'seekbackward',
        (details) => {
          const offset = details.seekOffset ?? DEFAULT_SEEK_OFFSET
          const { getCurrentTime, seekTo } = usePlayerStore.getState()
          seekTo(Math.max(0, getCurrentTime() - offset))
        },
      ],
    ]

    for (const [action, handler] of handlers) {
      try {
        mediaSession.setActionHandler(action, handler)
      } catch {
      }
    }

    return () => {
      if (!isMediaSessionSupported()) return
      for (const [action] of handlers) {
        try {
          navigator.mediaSession.setActionHandler(action, null)
        } catch {
        }
      }
    }
  }, [hasVideo])

  useEffect(() => {
    if (!isMediaSessionSupported()) return
    const { mediaSession } = navigator

    if (!currentVideo) {
      mediaSession.metadata = null
      mediaSession.playbackState = 'none'
      return
    }

    mediaSession.metadata = new MediaMetadata({
      title: currentVideo.title,
      artist: currentVideo.channelName,
      artwork: currentVideo.thumbnailUrl ? [{ src: currentVideo.thumbnailUrl }] : [],
    })
    mediaSession.playbackState = isPlaying ? 'playing' : 'paused'
  }, [currentVideo, isPlaying])

  useEffect(() => {
    return () => {
      if (!isMediaSessionSupported()) return
      navigator.mediaSession.metadata = null
      navigator.mediaSession.playbackState = 'none'
    }
  }, [])
}