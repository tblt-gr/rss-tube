import { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { socket } from '@/lib/socket'
import { queryKeys } from '@/lib/queryKeys'

interface RefreshProgress {
  current: number
  total: number
}

export function useRefresh() {
  const queryClient = useQueryClient()
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [progress, setProgress] = useState<RefreshProgress>({ current: 0, total: 0 })
  const triggeredRef = useRef(false)

  useEffect(() => {
    socket.connect()

    function onProgress(data: RefreshProgress) {
      setIsRefreshing(true)
      setProgress(data)
    }

    function onComplete() {
      setIsRefreshing(false)
      setProgress({ current: 0, total: 0 })
      triggeredRef.current = false
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
    }

    socket.on('refresh:progress', onProgress)
    socket.on('refresh:complete', onComplete)

    return () => {
      socket.off('refresh:progress', onProgress)
      socket.off('refresh:complete', onComplete)
      socket.disconnect()
    }
  }, [queryClient])

  const trigger = useCallback(async () => {
    if (triggeredRef.current) return
    triggeredRef.current = true
    setIsRefreshing(true)
    setProgress({ current: 0, total: 0 })
    try {
      await api.post('/feed/refresh', {})
    } catch {
      triggeredRef.current = false
      setIsRefreshing(false)
    }
  }, [])

  return { trigger, isRefreshing, progress }
}
