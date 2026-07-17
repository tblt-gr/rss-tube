import { useCallback, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { refreshAllChannelsMetadata } from '@/api/channels'
import { socket } from '@/lib/socket'
import { queryKeys } from '@/lib/query-keys'
import { useToastStore } from '@/stores/toast-store'

export function useChannelsMetadataRefresh() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const push = useToastStore((s) => s.push)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [progress, setProgress] = useState({ current: 0, total: 0, name: '' })

  useEffect(() => {
    function onProgress(data: { current: number; total: number; name: string }) {
      setIsRefreshing(true)
      setProgress({ current: data.current, total: data.total, name: data.name })
    }

    function onComplete(data: { updated: number; failed: number }) {
      setIsRefreshing(false)
      setProgress({ current: 0, total: 0, name: '' })
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.categories.list() })
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
      if (data.failed > 0) {
        push(
          t('configTab.refreshChannelsMetadataPartial', {
            updated: data.updated,
            failed: data.failed,
          }),
        )
      } else if (data.updated === 0) {
        push(t('configTab.refreshChannelsMetadataEmpty'))
      } else {
        push(t('configTab.refreshChannelsMetadataSuccess', { count: data.updated }))
      }
    }

    function onDisconnect() {
      setIsRefreshing(false)
    }

    socket.on('channels:metadata-progress', onProgress)
    socket.on('channels:metadata-complete', onComplete)
    socket.on('disconnect', onDisconnect)

    return () => {
      socket.off('channels:metadata-progress', onProgress)
      socket.off('channels:metadata-complete', onComplete)
      socket.off('disconnect', onDisconnect)
    }
  }, [queryClient, push, t])

  const trigger = useCallback(() => {
    if (isRefreshing) return
    setIsRefreshing(true)
    setProgress({ current: 0, total: 0, name: '' })
    refreshAllChannelsMetadata().catch(() => {
      setIsRefreshing(false)
      push(t('configTab.refreshChannelsMetadataError'), 'error')
    })
  }, [isRefreshing, push, t])

  return { trigger, isRefreshing, progress }
}
