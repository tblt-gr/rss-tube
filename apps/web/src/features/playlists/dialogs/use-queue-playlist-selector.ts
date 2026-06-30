import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { useAddVideoToPlaylist } from '@/api/playlists'
import { useSortedPlaylists } from '@/hooks/use-sorted-playlists'
import { ApiError } from '@/lib/api'
import { useToastStore } from '@/stores/toast-store'
import { getPlaylistDisplayName } from '@/lib/playlist-display-name'
import type { PlaylistSelectorState } from '@/features/playlists/dialogs/use-video-playlist-selector'

interface Props {
  queue: Video[]
  onClose: () => void
}

export function useQueuePlaylistSelector({ queue, onClose }: Props): PlaylistSelectorState {
  const { t } = useTranslation()
  const { playlists } = useSortedPlaylists()
  const { mutateAsync: addVideo } = useAddVideoToPlaylist()
  const push = useToastStore((s) => s.push)
  const [isPending, setIsPending] = useState(false)

  const onSelect = async (playlistSlug: string) => {
    if (isPending) return
    setIsPending(true)
    const playlist = playlists.find((p) => p.slug === playlistSlug)
    try {
      await Promise.all(
        queue.map((v) =>
          addVideo({ playlistSlug, videoId: v.id }).catch((err) => {
            if (err instanceof ApiError && err.status === 409) return
            throw err
          }),
        ),
      )
      if (playlist)
        push(t('toast.queueSavedToPlaylist', { name: getPlaylistDisplayName(playlist, t) }))
      onClose()
    } catch {
      push(t('common.error'), 'error')
    } finally {
      setIsPending(false)
    }
  }

  return {
    title: t('playlistSelectorDialog.title'),
    playlists,
    isPending,
    checkedSlugs: null,
    errorMessage: null,
    emptyMessage: t('playlistSelectorDialog.noPlaylists'),
    emptySearchMessage: t('playlistSelectorDialog.noSearchResults'),
    getItemAriaLabel: (playlist) =>
      t('playlistSelectorDialog.addAriaLabel', {
        title: t('player.queue'),
        name: getPlaylistDisplayName(playlist, t),
      }),
    onSelect,
  }
}
