import { useCallback, useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/queryKeys'

interface RefreshStatus {
  inProgress: boolean
  currentChannel: number
  totalChannels: number
}

export function useRefresh() {
  const queryClient = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  const [polling, setPolling] = useState(false)
  const seenInProgressRef = useRef(false)

  const { data: status } = useQuery({
    queryKey: queryKeys.refresh.status,
    queryFn: () => api.get<RefreshStatus>('/feed/refresh/status'),
    refetchInterval: polling ? 1000 : false,
    refetchIntervalInBackground: true,
  })

  const serverInProgress = status?.inProgress ?? false

  const pollStartRef = useRef(0)

  useEffect(() => {
    if (!polling) return

    if (serverInProgress) {
      seenInProgressRef.current = true
    }

    const shouldStop =
      (!serverInProgress && seenInProgressRef.current) ||
      (!serverInProgress && !seenInProgressRef.current && Date.now() - pollStartRef.current > 5000)

    if (shouldStop) {
      seenInProgressRef.current = false
      setPolling(false)
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
    }
  }, [serverInProgress, polling, queryClient])

  const isRefreshing = serverInProgress || polling
  const progress = {
    current: status?.currentChannel ?? 0,
    total: status?.totalChannels ?? 0,
  }

  const trigger = useCallback(() => {
    if (isRefreshing) return
    setError(null)
    seenInProgressRef.current = false
    pollStartRef.current = Date.now()
    setPolling(true)
    queryClient.invalidateQueries({ queryKey: queryKeys.refresh.status })
    api.post('/feed/refresh', {}).catch(() => {
      setError('Impossible de lancer le rafraîchissement')
      setPolling(false)
      seenInProgressRef.current = false
    })
  }, [isRefreshing, queryClient])

  const clearError = useCallback(() => setError(null), [])

  return { trigger, isRefreshing, progress, error, clearError }
}
