import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useChannels } from '@/api/channels'
import { PLAYER_STATE, usePlayerStore } from '@/stores/player-store'

interface PendingChannel {
  youtubeId: string
  name: string
}

export function useChannelNavigateWithSubscribeCheck() {
  const navigate = useNavigate()
  const { data: channels = [], isLoading } = useChannels()
  const [pendingChannel, setPendingChannel] = useState<PendingChannel | null>(null)

  const navigateToChannel = useCallback(
    (youtubeId: string, channelName: string) => {
      if (isLoading) return

      const isSubscribed = channels.some((c) => c.youtubeChannelId === youtubeId)
      if (isSubscribed) {
        const { playerState, minimize } = usePlayerStore.getState()
        if (playerState === PLAYER_STATE.FULLSCREEN) minimize()
        navigate(`/channel/${youtubeId}`)
      } else {
        setPendingChannel({ youtubeId, name: channelName })
      }
    },
    [channels, isLoading, navigate],
  )

  return { navigateToChannel, pendingChannel, clearPendingChannel: () => setPendingChannel(null) }
}
