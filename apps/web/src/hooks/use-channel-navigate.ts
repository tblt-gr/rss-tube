import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { PLAYER_STATE, usePlayerStore } from '@/stores/player-store'

export function useChannelNavigate(): (youtubeChannelId: string) => void {
  const navigate = useNavigate()
  return useCallback(
    (youtubeChannelId: string) => {
      const { playerState, minimize } = usePlayerStore.getState()
      if (playerState === PLAYER_STATE.FULLSCREEN) minimize()
      navigate(`/channel/${youtubeChannelId}`)
    },
    [navigate],
  )
}
