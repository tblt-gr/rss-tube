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

  const { data: status } = useQuery({
    queryKey: ['refresh', 'status'],
    queryFn: () => api.get<RefreshStatus>('/feed/refresh/status'),
    refetchInterval: (query) => {
      const data = query.state.data
      if (data?.inProgress) return 1000
      return false
    },
    refetchIntervalInBackground: true,
  })

  const isRefreshing = status?.inProgress ?? false
  const progress = {
    current: status?.currentChannel ?? 0,
    total: status?.totalChannels ?? 0,
  }

  const [wasRefreshing, setWasRefreshing] = useState(false)
  if (isRefreshing && !wasRefreshing) {
    setWasRefreshing(true)
  }
  if (!isRefreshing && wasRefreshing) {
    setWasRefreshing(false)
    queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
  }

  const trigger = useCallback(async () => {
    if (isRefreshing) return
    setError(null)
    try {
      await api.post('/feed/refresh', {})
      queryClient.invalidateQueries({ queryKey: ['refresh', 'status'] })
    } catch {
      setError('Impossible de lancer le rafraîchissement')
    }
  }, [isRefreshing, queryClient])

  return { trigger, isRefreshing, progress, error, clearError: () => setError(null) }
}
