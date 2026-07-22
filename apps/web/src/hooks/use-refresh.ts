import { useCallback, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useCategories } from '@/api/categories'
import { useChannelByYoutubeId } from '@/api/channels'
import { api } from '@/lib/api'
import { socket } from '@/lib/socket'
import { queryKeys } from '@/lib/query-keys'
import { useRefreshStore, type RefreshTarget } from '@/stores/refresh-store'
import { useToastStore } from '@/stores/toast-store'

export function useRefreshEvents() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const push = useToastStore((s) => s.push)
  const setProgress = useRefreshStore((s) => s.setProgress)
  const stop = useRefreshStore((s) => s.stop)
  const target = useRefreshStore((s) => s.target)

  const { data: categories = [] } = useCategories()
  const { data: channel } = useChannelByYoutubeId(target.channelId ?? null)

  const targetName = target.channelId
    ? channel?.name
    : target.categoryId
      ? categories.find((c) => c.id === target.categoryId)?.name
      : undefined

  useEffect(() => {
    function onProgress(data: { current: number; total: number }) {
      setProgress(data.current, data.total)
    }

    function onComplete(data: { newVideos: number }) {
      stop()
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
      const newVideos = Number.isInteger(data.newVideos) && data.newVideos > 0 ? data.newVideos : 0

      if (newVideos > 0) {
        push(
          targetName
            ? t('toast.newVideosInTarget', { count: newVideos, name: targetName })
            : t('toast.newVideosAvailable', { count: newVideos }),
        )
        return
      }

      if (target.channelId) {
        push(
          targetName
            ? t('toast.channelUpToDateNamed', { name: targetName })
            : t('toast.channelUpToDate'),
        )
        return
      }

      if (target.categoryId) {
        push(
          targetName
            ? t('toast.categoryUpToDateNamed', { name: targetName })
            : t('toast.categoryUpToDate'),
        )
        return
      }

      push(t('toast.feedUpToDate'))
    }

    socket.on('refresh:progress', onProgress)
    socket.on('refresh:complete', onComplete)
    socket.on('disconnect', stop)

    return () => {
      socket.off('refresh:progress', onProgress)
      socket.off('refresh:complete', onComplete)
      socket.off('disconnect', stop)
    }
  }, [queryClient, push, t, setProgress, stop, target, targetName])
}

export function useRefresh() {
  const { t } = useTranslation()
  const isRefreshing = useRefreshStore((s) => s.isRefreshing)
  const progress = useRefreshStore((s) => s.progress)
  const error = useRefreshStore((s) => s.error)
  const start = useRefreshStore((s) => s.start)
  const stop = useRefreshStore((s) => s.stop)
  const setError = useRefreshStore((s) => s.setError)

  const trigger = useCallback(
    (target: RefreshTarget = {}) => {
      if (isRefreshing) return
      const { channelId, categoryId } = target
      start(channelId ? { channelId } : categoryId ? { categoryId } : {})
      const body = channelId ? { channelId } : categoryId ? { categoryId } : {}
      api.post('/feed/refresh', { force: true, ...body }).catch(() => {
        setError(t('header.refreshError'))
        stop()
      })
    },
    [isRefreshing, start, stop, setError, t],
  )

  const clearError = useCallback(() => setError(null), [setError])

  return { trigger, isRefreshing, progress, error, clearError }
}
