import { useCallback, useState } from 'react'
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
  const [triggered, setTriggered] = useState(false)

  const { data: status } = useQuery({
    queryKey: ['refresh', 'status'],
    queryFn: () => api.get<RefreshStatus>('/feed/refresh/status'),
    refetchInterval: (query) => {
      const data = query.state.data
      if (data?.inProgress || triggered) return 1000
      return false
    },
    refetchIntervalInBackground: true,
  })

  const serverInProgress = status?.inProgress ?? false
  const isRefreshing = serverInProgress || triggered

  // Clear triggered flag once server confirms in progress
  if (serverInProgress && triggered) {
    setTriggered(false)
  }

  const progress = {
    current: status?.currentChannel ?? 0,
    total: status?.totalChannels ?? 0,
  }

  const [wasRefreshing, setWasRefreshing] = useState(false)
  if (serverInProgress && !wasRefreshing) {
    setWasRefreshing(true)
  }
  if (!serverInProgress && wasRefreshing) {
    setWasRefreshing(false)
    queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
  }

  const trigger = useCallback(() => {
    if (isRefreshing) return
    setError(null)
    setTriggered(true)
    // Fire and forget — polling will track progress
    api.post('/feed/refresh', {}).catch(() => {
      setError('Impossible de lancer le rafraîchissement')
      setTriggered(false)
    })
    // Force immediate status fetch to kick-start polling
    queryClient.invalidateQueries({ queryKey: ['refresh', 'status'] })
  }, [isRefreshing, queryClient])

  return { trigger, isRefreshing, progress, error, clearError: () => setError(null) }
}
