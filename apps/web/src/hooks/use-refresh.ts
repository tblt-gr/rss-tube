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
  const wasInProgressRef = useRef(false)

  const { data: status } = useQuery({
    queryKey: ['refresh', 'status'],
    queryFn: () => api.get<RefreshStatus>('/feed/refresh/status'),
    refetchInterval: polling ? 1000 : false,
    refetchIntervalInBackground: true,
  })

  const serverInProgress = status?.inProgress ?? false

  useEffect(() => {
    if (serverInProgress) {
      wasInProgressRef.current = true
    }
    if (!serverInProgress && wasInProgressRef.current) {
      wasInProgressRef.current = false
      setPolling(false)
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
    }
  }, [serverInProgress, queryClient])

  const isRefreshing = serverInProgress || polling
  const progress = {
    current: status?.currentChannel ?? 0,
    total: status?.totalChannels ?? 0,
  }

  const trigger = useCallback(() => {
    if (isRefreshing) return
    setError(null)
    setPolling(true)
    api
      .post('/feed/refresh', {})
      .then(() => {
        // Fallback: if polling missed the in-progress state, clean up here
        setPolling(false)
        queryClient.invalidateQueries({ queryKey: ['refresh', 'status'] })
        queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
      })
      .catch(() => {
        setError('Impossible de lancer le rafraîchissement')
        setPolling(false)
      })
    queryClient.invalidateQueries({ queryKey: ['refresh', 'status'] })
  }, [isRefreshing, queryClient])

  return { trigger, isRefreshing, progress, error, clearError: () => setError(null) }
}
