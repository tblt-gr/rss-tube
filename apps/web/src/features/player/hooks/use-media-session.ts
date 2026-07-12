import { useEffect } from 'react'
import { usePlayerStore } from '@/stores/player-store'
import { useMediaSessionAnchor } from '@/features/player/hooks/use-media-session-anchor'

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

  useMediaSessionAnchor()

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
          const { getCurrentTime, getDuration, seekTo } = usePlayerStore.getState()
          const target = getCurrentTime() + offset
          const duration = getDuration()
          seekTo(duration > 0 ? Math.min(duration, target) : target)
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
      const { mediaSession } = navigator
      for (const [action] of handlers) {
        try {
          mediaSession.setActionHandler(action, null)
        } catch {
        }
      }
      mediaSession.metadata = null
      mediaSession.playbackState = 'none'
    }
  }, [hasVideo])

  useEffect(() => {
    if (!isMediaSessionSupported() || !currentVideo) return
    const { mediaSession } = navigator

    mediaSession.metadata = new MediaMetadata({
      title: currentVideo.title,
      artist: currentVideo.channelName,
      artwork: currentVideo.thumbnailUrl ? [{ src: currentVideo.thumbnailUrl }] : [],
    })
    mediaSession.playbackState = isPlaying ? 'playing' : 'paused'
  }, [currentVideo, isPlaying])
}