import { useEffect, useState } from 'react'
import { usePlayerStore } from '@/stores/player-store'

export type CurrentPlayback = { videoId: number; seconds: number } | null

export function useCurrentPlayback(currentVideoId: number | null): CurrentPlayback {
  const [currentPlayback, setCurrentPlayback] = useState<CurrentPlayback>(null)

  useEffect(() => {
    if (currentVideoId == null) {
      setCurrentPlayback(null)
      return
    }

    const updatePlaybackSeconds = () => {
      const pos = usePlayerStore.getState().getCurrentTime()
      setCurrentPlayback({ videoId: currentVideoId, seconds: Math.max(0, Math.floor(pos)) })
    }

    updatePlaybackSeconds()
    const interval = setInterval(updatePlaybackSeconds, 500)
    return () => clearInterval(interval)
  }, [currentVideoId])

  return currentPlayback
}
