import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAddAllVideosToPlaylist } from '@/api/playlists'
import { useSortedPlaylists } from '@/hooks/use-sorted-playlists'
import { useToastStore } from '@/stores/toast-store'
import { getPlaylistDisplayName } from '@/lib/playlist-display-name'
import type { PlaylistSelectorState } from '@/features/playlists/dialogs/use-video-playlist-selector'

interface Props {
  sourcePlaylistSlug: string
  sourcePlaylistName: string
  onClose: () => void
}

export function useAddAllPlaylistSelector({
  sourcePlaylistSlug,
  sourcePlaylistName,
  onClose,
}: Props): PlaylistSelectorState {
  const { t } = useTranslation()
  const { playlists } = useSortedPlaylists()
  const { mutateAsync: addAll } = useAddAllVideosToPlaylist()
  const push = useToastStore((s) => s.push)
  const [isPending, setIsPending] = useState(false)

  const targetPlaylists = playlists.filter((p) => p.slug !== sourcePlaylistSlug)

  const onSelect = async (targetSlug: string) => {
    if (isPending) return
    setIsPending(true)
    try {
      const { added } = await addAll({ sourceSlug: sourcePlaylistSlug, targetSlug })
      const targetPlaylist = playlists.find((p) => p.slug === targetSlug)
      const targetName = targetPlaylist ? getPlaylistDisplayName(targetPlaylist, t) : targetSlug
      push(t('toast.addedAllToPlaylist', { count: added, name: targetName }), 'success')
      onClose()
    } catch {
      push(t('common.error'), 'error')
      setIsPending(false)
    }
  }

  return {
    title: t('addAllToPlaylistDialog.title', { name: sourcePlaylistName }),
    playlists: targetPlaylists,
    isPending,
    checkedSlugs: null,
    errorMessage: null,
    emptyMessage: t('addAllToPlaylistDialog.noPlaylists'),
    emptySearchMessage: t('addAllToPlaylistDialog.noSearchResults'),
    getItemAriaLabel: (playlist) =>
      t('addAllToPlaylistDialog.selectAriaLabel', {
        name: getPlaylistDisplayName(playlist, t),
      }),
    onSelect,
  }
}
