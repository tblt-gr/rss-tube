import { useCallback, useEffect } from 'react'
import type { Video } from '@shared/schemas/video.schema'
import { useUpdateVideoPosition } from '@/api/videos'
import { usePlayerStore } from '@/stores/player-store'
import { usePlaybackProgress } from '@/features/player/hooks/use-playback-progress'
import { useWatchSession } from '@/features/player/hooks/use-watch-session'

interface UsePlayerPlaybackOptions {
  currentVideo: Video | null
  isPlaying: boolean
  isEphemeral: boolean
  hideWatchedGlobal: boolean
  savePosition: (seconds: number) => void
  playNext: () => void
}

export function usePlayerPlayback({
  currentVideo,
  isPlaying,
  isEphemeral,
  hideWatchedGlobal,
  savePosition,
  playNext,
}: UsePlayerPlaybackOptions) {
  const { mutate: updateVideoPosition } = useUpdateVideoPosition()
  const {
    activeSessionIdRef,
    watchedDurationRef,
    heartbeatSession,
    ensureSessionOpen,
    closeActiveSession,
  } = useWatchSession()

  useEffect(() => {
    watchedDurationRef.current = 0
    return () => {
      closeActiveSession()
      watchedDurationRef.current = 0
    }
  }, [closeActiveSession, currentVideo?.id, watchedDurationRef])

  useEffect(() => {
    if (!isPlaying || currentVideo == null || isEphemeral) return
    ensureSessionOpen(currentVideo.id)
  }, [currentVideo?.id, ensureSessionOpen, isEphemeral, isPlaying])

  usePlaybackProgress({
    isPlaying,
    currentVideoId: isEphemeral ? null : (currentVideo?.id ?? null),
    savePosition,
    updateVideoPosition,
    heartbeatSession,
    watchedDurationRef,
    activeSessionIdRef,
  })

  const handlePlaybackEnd = useCallback(() => {
    const video = usePlayerStore.getState().currentVideo
    if (video) {
      const rawDuration = usePlayerStore.getState().getDuration()
      const rawPosition = usePlayerStore.getState().getCurrentTime()
      const resolvedDuration = rawDuration > 0 ? Math.floor(rawDuration) : (video.duration ?? 0)
      const fallbackPosition = rawPosition > 0 ? Math.floor(rawPosition) : resolvedDuration
      const duration =
        resolvedDuration > 0
          ? resolvedDuration
          : fallbackPosition > 0
            ? fallbackPosition
            : undefined
      const position = duration ?? Math.max(0, Math.floor(rawPosition))

      if (position > 0 && video.isEphemeral !== true) {
        savePosition(position)
        updateVideoPosition({
          videoId: video.id,
          position,
          ...(duration != null ? { duration } : {}),
          hideFromFeedOnWatched: hideWatchedGlobal,
        })
      }

      if (video.isEphemeral !== true) {
        closeActiveSession({ position, ...(duration != null ? { videoDuration: duration } : {}) })
      }
    }

    if (usePlayerStore.getState().repeatMode === 'one') {
      if (video) {
        watchedDurationRef.current = 0
        ensureSessionOpen(video.id)
      }
      usePlayerStore.getState().seekTo(0)
    } else {
      playNext()
    }
  }, [
    closeActiveSession,
    ensureSessionOpen,
    hideWatchedGlobal,
    playNext,
    savePosition,
    updateVideoPosition,
    watchedDurationRef,
  ])

  return { closeActiveSession, handlePlaybackEnd }
}
