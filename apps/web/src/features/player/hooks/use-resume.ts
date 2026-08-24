import { useCallback, useEffect, useRef } from 'react'
import type { Video } from '@shared/schemas/video.schema'
import { usePlayerStore } from '@/stores/player-store'

interface UseResumeOptions {
  currentVideo: Video | null
  setIsPlaying: (playing: boolean) => void
  setTogglePlayback: (fn: (() => void) | null) => void
  setSeekTo: (fn: ((seconds: number) => void) | null) => void
  setGetCurrentTime: (fn: (() => number) | null) => void
  setGetDuration: (fn: (() => number) | null) => void
}

export function useResume({
  currentVideo,
  setIsPlaying,
  setTogglePlayback,
  setSeekTo,
  setGetCurrentTime,
  setGetDuration,
}: UseResumeOptions) {
  const restoredForVideoRef = useRef<number | null>(null)
  const pauseAfterLoadRef = useRef(false)

  useEffect(() => {
    return () => {
      setTogglePlayback(null)
      setSeekTo(null)
      setGetCurrentTime(null)
      setGetDuration(null)
    }
  }, [setGetCurrentTime, setGetDuration, setSeekTo, setTogglePlayback])

  useEffect(() => {
    restoredForVideoRef.current = null
  }, [currentVideo?.id])

  useEffect(() => {
    if (!currentVideo) pauseAfterLoadRef.current = false
  }, [currentVideo])

  const handleStateChange = useCallback(
    (state: number) => {
      setIsPlaying(state === 1)
      if (state !== 1) return

      const restoreStartPosition = () => {
        if (restoredForVideoRef.current === currentVideo?.id) return
        restoredForVideoRef.current = currentVideo?.id ?? null
        const startPosition = usePlayerStore.getState().consumePendingStart()
        if (startPosition !== null) {
          usePlayerStore.getState().seekTo(startPosition)
        } else {
          const savedPosition = currentVideo?.savedPosition ?? 0
          const isAlreadyWatched = currentVideo?.watchedAt != null
          if (!isAlreadyWatched && savedPosition > 0) {
            usePlayerStore.getState().seekTo(savedPosition)
          }
        }
      }

      if (pauseAfterLoadRef.current) {
        pauseAfterLoadRef.current = false
        usePlayerStore.getState().togglePlayback()
        restoreStartPosition()
        return
      }
      restoreStartPosition()
    },
    [currentVideo, setIsPlaying],
  )

  const pauseAfterNextLoad = useCallback(() => {
    pauseAfterLoadRef.current = true
  }, [])

  return { handleStateChange, pauseAfterNextLoad }
}
