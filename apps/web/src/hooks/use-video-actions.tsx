import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { useAddVideoToPlaylist, useRemoveVideoFromPlaylist, usePlaylists } from '@/api/playlists'
import { ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { createVideoContextMenuItems } from '@/components/ui/context-menu/video-context-menu'
import { ApiError } from '@/lib/api'
import { usePlayerStore } from '@/stores/player-store'
import { useToastStore } from '@/stores/toast-store'
import { usePlaylistSelectorDialog } from '@/hooks/use-playlist-selector-dialog'

type StandardVideoAction = 'addToQueue' | 'watchLater' | 'saveToPlaylist'

interface StandardVideoMenuOptions {
  labels?: Partial<Record<StandardVideoAction | 'hideVideo', string>>
  onHide?: (video: Video) => void
}

export function useVideoActions() {
  const { t } = useTranslation()
  const addToQueue = usePlayerStore((s) => s.addToQueue)
  const push = useToastStore((s) => s.push)
  const { data: playlists = [] } = usePlaylists()
  const { mutate: addVideoToPlaylist } = useAddVideoToPlaylist()
  const { mutate: removeVideoFromPlaylist } = useRemoveVideoFromPlaylist()
  const { openPlaylistSelector, playlistSelectorDialog } = usePlaylistSelectorDialog()

  const handleAddToQueue = useCallback(
    (video: Video) => {
      const added = addToQueue(video)
      push(
        t(added ? 'toast.addedToQueue' : 'toast.alreadyInQueue'),
        'success',
        video.thumbnailUrl ?? undefined,
        video.title,
      )
    },
    [addToQueue, push, t],
  )

  const handleWatchLater = useCallback(
    (video: Video) => {
      const watchLater = playlists.find((p) => p.type === 'WATCH_LATER')
      if (!watchLater) {
        push(t('common.error'), 'error')
        return
      }
      addVideoToPlaylist(
        { playlistSlug: watchLater.slug, videoId: video.id },
        {
          onSuccess: () =>
            push(t('toast.addedToWatchLater'), 'success', video.thumbnailUrl ?? undefined, video.title, {
              label: t('toast.undo'),
              onClick: () => removeVideoFromPlaylist({ playlistSlug: watchLater.slug, videoId: video.id }),
            }),
          onError: (error: Error) => {
            if (error instanceof ApiError && error.status === 409) {
              push(t('toast.alreadyInWatchLater'), 'success', video.thumbnailUrl ?? undefined, video.title)
            } else {
              push(t('common.error'), 'error')
            }
          },
        },
      )
    },
    [playlists, addVideoToPlaylist, removeVideoFromPlaylist, push, t],
  )

  const createStandardVideoMenuItems = useCallback(
    (video: Video, options: StandardVideoMenuOptions = {}): ContextMenuEntry[] => {
      const items: ContextMenuEntry[] = [
        ...createVideoContextMenuItems(video, t, [
          {
            type: 'addToQueue',
            label: options.labels?.addToQueue,
            onSelect: handleAddToQueue,
          },
          {
            type: 'watchLater',
            label: options.labels?.watchLater,
            onSelect: handleWatchLater,
          },
          {
            type: 'saveToPlaylist',
            label: options.labels?.saveToPlaylist,
            onSelect: openPlaylistSelector,
          },
        ]),
      ]

      if (options.onHide) {
        items.push(
          { separator: true },
          ...createVideoContextMenuItems(video, t, [
            {
              type: video.isHidden ? 'unhideVideo' : 'hideVideo',
              label: video.isHidden ? undefined : options.labels?.hideVideo,
              onSelect: options.onHide,
            },
          ]),
        )
      }

      return items
    },
    [handleAddToQueue, handleWatchLater, openPlaylistSelector, t],
  )

  return {
    handleAddToQueue,
    handleWatchLater,
    handleSaveToPlaylist: openPlaylistSelector,
    createStandardVideoMenuItems,
    playlistSelectorDialog,
  }
}
