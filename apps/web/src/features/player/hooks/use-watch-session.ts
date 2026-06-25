import { useCallback, useRef } from 'react'
import { useCloseWatchSession, useHeartbeatSession, useOpenWatchSession } from '@/api/history'
import { usePlayerStore } from '@/stores/player-store'

export function useWatchSession() {
  const activeSessionIdRef = useRef<number | null>(null)
  const watchedDurationRef = useRef<number>(0)

  const { mutateAsync: openWatchSession } = useOpenWatchSession()
  const { mutate: heartbeatSession } = useHeartbeatSession()
  const { mutate: closeWatchSession } = useCloseWatchSession()

  const closeActiveSession = useCallback(
    (extra?: { position?: number; videoDuration?: number }) => {
      if (activeSessionIdRef.current === null) return
      const sessionId = activeSessionIdRef.current
      const pos = extra?.position ?? usePlayerStore.getState().getCurrentTime()
      const { position: _position, ...rest } = extra ?? {}
      closeWatchSession(
        {
          sessionId,
          position: Math.max(0, Math.floor(pos)),
          watchedDuration: watchedDurationRef.current,
          ...rest,
        },
        { onError: () => {} },
      )
      activeSessionIdRef.current = null
    },
    [closeWatchSession],
  )

  return {
    activeSessionIdRef,
    watchedDurationRef,
    openWatchSession,
    heartbeatSession,
    closeWatchSession,
    closeActiveSession,
  }
}
