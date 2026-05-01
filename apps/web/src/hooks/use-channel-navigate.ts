import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { PLAYER_STATE, usePlayerStore } from '@/stores/player-store'

export function useChannelNavigate(): (channelId: number) => void {
  const navigate = useNavigate()
  const playerState = usePlayerStore((s) => s.playerState)
  const minimize = usePlayerStore((s) => s.minimize)

  return useCallback(
    (channelId: number) => {
      if (playerState === PLAYER_STATE.FULLSCREEN) minimize()
      navigate(`/channel/${channelId}`)
    },
    [playerState, minimize, navigate],
  )
}
