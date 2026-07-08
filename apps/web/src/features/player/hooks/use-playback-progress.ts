import { type MutableRefObject, useEffect } from 'react'
import { usePlayerStore } from '@/stores/player-store'
import type { useUpdateVideoPosition } from '@/api/videos'
import type { useHeartbeatSession } from '@/api/history'

type UpdateVideoPosition = ReturnType<typeof useUpdateVideoPosition>['mutate']
type HeartbeatSession = ReturnType<typeof useHeartbeatSession>['mutate']

type UsePlaybackProgressParams = {
  isPlaying: boolean
  currentVideoId: number | null
  savePosition: (position: number) => void
  updateVideoPosition: UpdateVideoPosition
  heartbeatSession: HeartbeatSession
  watchedDurationRef: MutableRefObject<number>
  activeSessionIdRef: MutableRefObject<number | null>
}

export function usePlaybackProgress({
  isPlaying,
  currentVideoId,
  savePosition,
  updateVideoPosition,
  heartbeatSession,
  watchedDurationRef,
  activeSessionIdRef,
}: UsePlaybackProgressParams) {
  useEffect(() => {
    if (!isPlaying || currentVideoId == null) return
    const interval = setInterval(() => {
      const video = usePlayerStore.getState().currentVideo
      if (!video) return
      const pos = usePlayerStore.getState().getCurrentTime()
      if (pos > 0) {
        const rawDuration = usePlayerStore.getState().getDuration()
        const resolvedDuration = rawDuration > 0 ? Math.floor(rawDuration) : (video.duration ?? 0)
        const duration = resolvedDuration > 0 ? resolvedDuration : undefined
        savePosition(Math.floor(pos))
        updateVideoPosition({ videoId: video.id, position: Math.floor(pos), duration })
      }
      watchedDurationRef.current += 5
      if (activeSessionIdRef.current !== null) {
        const sessionId = activeSessionIdRef.current
        const pos = usePlayerStore.getState().getCurrentTime()
        heartbeatSession(
          {
            sessionId,
            position: Math.max(0, Math.floor(pos)),
            watchedDuration: watchedDurationRef.current,
          },
          { onError: () => {} },
        )
      }
    }, 5000)
    return () => clearInterval(interval)
  }, [isPlaying, currentVideoId, savePosition, updateVideoPosition, heartbeatSession])
}
