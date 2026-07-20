import { useCallback, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { backfillVideosMetadata, cancelBackfillVideosMetadata } from '@/api/videos'
import { socket } from '@/lib/socket'
import { queryKeys } from '@/lib/query-keys'
import { useToastStore } from '@/stores/toast-store'

export function useVideosMetadataBackfill() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const push = useToastStore((s) => s.push)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isCancelling, setIsCancelling] = useState(false)
  const [progress, setProgress] = useState({ current: 0, total: 0, title: '' })

  useEffect(() => {
    function onProgress(data: { current: number; total: number; title: string }) {
      setIsRefreshing(true)
      setProgress({ current: data.current, total: data.total, title: data.title })
    }

    function onComplete(data: { updated: number; failed: number; cancelled?: boolean }) {
      setIsRefreshing(false)
      setIsCancelling(false)
      setProgress({ current: 0, total: 0, title: '' })
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.all })
      if (data.cancelled) {
        push(
          data.failed > 0
            ? t('configTab.backfillVideosMetadataCancelledPartial', {
                updated: data.updated,
                failed: data.failed,
              })
            : t('configTab.backfillVideosMetadataCancelled', { updated: data.updated }),
        )
        return
      }
      if (data.failed > 0) {
        push(
          t('configTab.backfillVideosMetadataPartial', {
            updated: data.updated,
            failed: data.failed,
          }),
        )
      } else if (data.updated === 0) {
        push(t('configTab.backfillVideosMetadataEmpty'))
      } else {
        push(t('configTab.backfillVideosMetadataSuccess', { count: data.updated }))
      }
    }

    function onDisconnect() {
      setIsRefreshing(false)
      setIsCancelling(false)
    }

    socket.on('videos:metadata-progress', onProgress)
    socket.on('videos:metadata-complete', onComplete)
    socket.on('disconnect', onDisconnect)

    return () => {
      socket.off('videos:metadata-progress', onProgress)
      socket.off('videos:metadata-complete', onComplete)
      socket.off('disconnect', onDisconnect)
    }
  }, [queryClient, push, t])

  const trigger = useCallback(() => {
    if (isRefreshing) return
    setIsRefreshing(true)
    setProgress({ current: 0, total: 0, title: '' })
    backfillVideosMetadata().catch(() => {
      setIsRefreshing(false)
      push(t('configTab.backfillVideosMetadataError'), 'error')
    })
  }, [isRefreshing, push, t])

  const cancel = useCallback(() => {
    if (!isRefreshing || isCancelling) return
    setIsCancelling(true)
    cancelBackfillVideosMetadata().catch(() => {
      setIsCancelling(false)
      push(t('configTab.backfillVideosMetadataCancelError'), 'error')
    })
  }, [isRefreshing, isCancelling, push, t])

  return { trigger, cancel, isRefreshing, isCancelling, progress }
}
