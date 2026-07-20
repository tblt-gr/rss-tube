import { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '@/lib/api'
import { socket } from '@/lib/socket'
import { queryKeys } from '@/lib/query-keys'
import { useToastStore } from '@/stores/toast-store'

export function useRefresh() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const push = useToastStore((s) => s.push)
  const [error, setError] = useState<string | null>(null)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [progress, setProgress] = useState({ current: 0, total: 0 })
  const isChannelRefresh = useRef(false)

  useEffect(() => {
    function onProgress(data: { current: number; total: number }) {
      setIsRefreshing(true)
      setProgress({ current: data.current, total: data.total })
    }

    function onComplete(data: { newVideos: number }) {
      setIsRefreshing(false)
      setProgress({ current: 0, total: 0 })
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
      const newVideos = Number.isInteger(data.newVideos) && data.newVideos > 0 ? data.newVideos : 0
      if (newVideos > 0) {
        push(t('toast.newVideosAvailable', { count: newVideos }))
      } else {
        push(t(isChannelRefresh.current ? 'toast.channelUpToDate' : 'toast.feedUpToDate'))
      }
      isChannelRefresh.current = false
    }

    function onDisconnect() {
      setIsRefreshing(false)
    }

    socket.on('refresh:progress', onProgress)
    socket.on('refresh:complete', onComplete)
    socket.on('disconnect', onDisconnect)

    return () => {
      socket.off('refresh:progress', onProgress)
      socket.off('refresh:complete', onComplete)
      socket.off('disconnect', onDisconnect)
    }
  }, [queryClient, push, t])

  const trigger = useCallback(
    (channelId?: string) => {
      if (isRefreshing) return
      isChannelRefresh.current = Boolean(channelId)
      setError(null)
      setIsRefreshing(true)
      setProgress({ current: 0, total: 0 })
      api.post('/feed/refresh', { force: true, ...(channelId ? { channelId } : {}) }).catch(() => {
        setError(t('header.refreshError'))
        setIsRefreshing(false)
      })
    },
    [isRefreshing, t],
  )

  const clearError = useCallback(() => setError(null), [])

  return { trigger, isRefreshing, progress, error, clearError }
}
