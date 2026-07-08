import { useCallback, useRef } from 'react'
import { useCloseWatchSession, useHeartbeatSession, useOpenWatchSession } from '@/api/history'
import { usePlayerStore } from '@/stores/player-store'

export function useWatchSession() {
  const activeSessionIdRef = useRef<number | null>(null)
  const sessionVideoIdRef = useRef<number | null>(null)
  const openingRef = useRef(false)
  const watchedDurationRef = useRef<number>(0)

  const { mutateAsync: openWatchSession } = useOpenWatchSession()
  const { mutate: heartbeatSession } = useHeartbeatSession()
  const { mutate: closeWatchSession } = useCloseWatchSession()

  const closeActiveSession = useCallback(
    (extra?: { position?: number; videoDuration?: number }) => {
      const sessionId = activeSessionIdRef.current
      activeSessionIdRef.current = null
      sessionVideoIdRef.current = null
      if (sessionId === null) return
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
    },
    [closeWatchSession],
  )

  const ensureSessionOpen = useCallback(
    (videoId: number) => {
      if (activeSessionIdRef.current !== null || openingRef.current) return
      openingRef.current = true
      sessionVideoIdRef.current = videoId
      void openWatchSession({ videoId })
        .then((data) => {
          openingRef.current = false
          if (usePlayerStore.getState().currentVideo?.id !== videoId) {
            const pos = usePlayerStore.getState().getCurrentTime()
            closeWatchSession(
              {
                sessionId: data.id,
                position: Math.max(0, Math.floor(pos)),
                watchedDuration: watchedDurationRef.current,
              },
              { onError: () => {} },
            )
            sessionVideoIdRef.current = null
            return
          }
          activeSessionIdRef.current = data.id
        })
        .catch(() => {
          openingRef.current = false
          sessionVideoIdRef.current = null
        })
    },
    [openWatchSession, closeWatchSession],
  )

  return {
    activeSessionIdRef,
    watchedDurationRef,
    heartbeatSession,
    ensureSessionOpen,
    closeActiveSession,
  }
}
