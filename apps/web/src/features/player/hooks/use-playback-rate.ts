import { useCallback } from 'react'
import { useSettings } from '@/api/settings'
import { stepPlaybackRate } from '@/lib/playback-rate'
import { usePlayerStore } from '@/stores/player-store'

export function usePlaybackRate() {
  const { data: settings } = useSettings()
  const sessionRate = usePlayerStore((s) => s.playbackRate)
  const setPlaybackRate = usePlayerStore((s) => s.setPlaybackRate)
  const announcePlaybackRate = usePlayerStore((s) => s.announcePlaybackRate)
  const playbackRate = sessionRate ?? settings?.defaultPlaybackSpeed ?? 1

  const stepRate = useCallback(
    (direction: 1 | -1) => {
      const next = stepPlaybackRate(playbackRate, direction)
      setPlaybackRate(next)
      announcePlaybackRate(next)
    },
    [playbackRate, setPlaybackRate, announcePlaybackRate],
  )

  return { playbackRate, setPlaybackRate, stepRate }
}
