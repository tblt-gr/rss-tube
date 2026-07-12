import { useEffect, useRef } from 'react'
import { usePlayerStore } from '@/stores/player-store'
import { SILENT_AUDIO_DATA_URI } from '@/features/player/hooks/silent-audio'

export function useMediaSessionAnchor() {
  const hasVideo = usePlayerStore((s) => s.currentVideo != null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    if (!hasVideo || typeof Audio === 'undefined') return

    let audio = audioRef.current
    if (!audio) {
      audio = new Audio(SILENT_AUDIO_DATA_URI)
      audio.loop = true
      audio.preload = 'auto'
      audioRef.current = audio
    }

    try {
      const playback = audio.play()
      if (playback && typeof playback.catch === 'function') playback.catch(() => {})
    } catch {
    }

    return () => {
      try {
        audioRef.current?.pause()
      } catch {
      }
    }
  }, [hasVideo])

  useEffect(() => {
    return () => {
      try {
        audioRef.current?.pause()
      } catch {
      }
      audioRef.current = null
    }
  }, [])
}
