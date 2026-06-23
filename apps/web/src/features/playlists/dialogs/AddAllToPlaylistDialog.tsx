import * as React from 'react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import type { Playlist } from '@shared/schemas/playlist.schema'
import { playlistDetailQueryOptions, useAddVideoToPlaylist } from '@/api/playlists'
import { useSortedPlaylists } from '@/hooks/use-sorted-playlists'
import { useDominantColor } from '@/hooks/use-dominant-color'
import { getPlaylistDisplayName } from '@/lib/playlist-display-name'
import { extractErrorCode } from '@/lib/extract-error-code'
import { Dialog } from '@/components/ui/dialog/Dialog'
import { SearchInput } from '@/components/ui/search-input/SearchInput'
import { Button } from '@/components/ui/button/Button'
import { useToastStore } from '@/stores/toast-store'
import { CreatePlaylistDialog } from './CreatePlaylistDialog'
import styles from './AddAllToPlaylistDialog.module.css'

interface PlaylistItemProps {
  playlist: Playlist
  isPending: boolean
  onSelect: (slug: string) => void
}

function PlaylistItem({ playlist, isPending, onSelect }: PlaylistItemProps) {
  const { t } = useTranslation()
  const dominantColor = useDominantColor(playlist.thumbnailUrl ?? undefined)
  const stackStyle = { '--stack-color': `rgba(${dominantColor}, 0.7)` } as React.CSSProperties

  return (
    <button
      className={styles.playlistItem}
      onClick={() => onSelect(playlist.slug)}
      disabled={isPending}
      aria-label={t('addAllToPlaylistDialog.selectAriaLabel', {
        name: getPlaylistDisplayName(playlist, t),
      })}
    >
      <div className={styles.thumbnailWrapper} style={stackStyle}>
        <div className={styles.thumbnailStack} />
        {playlist.thumbnailUrl ? (
          <img className={styles.thumbnail} src={playlist.thumbnailUrl} alt="" loading="lazy" />
        ) : (
          <span className={styles.thumbnailPlaceholder} />
        )}
      </div>
      <span className={styles.playlistName}>{getPlaylistDisplayName(playlist, t)}</span>
    </button>
  )
}

interface AddAllToPlaylistDialogProps {
  sourcePlaylistSlug: string
  sourcePlaylistName: string
  onClose: () => void
}

export function AddAllToPlaylistDialog({
  sourcePlaylistSlug,
  sourcePlaylistName,
  onClose,
}: AddAllToPlaylistDialogProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { playlists } = useSortedPlaylists()
  const { mutateAsync } = useAddVideoToPlaylist()
  const push = useToastStore((s) => s.push)
  const [isPending, setIsPending] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [showCreate, setShowCreate] = useState(false)

  const targetPlaylists = playlists.filter((p) => p.slug !== sourcePlaylistSlug)

  const filteredPlaylists = targetPlaylists.filter((p) => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) return true
    return getPlaylistDisplayName(p, t).toLowerCase().includes(query)
  })

  const handleSelect = async (targetSlug: string) => {
    setIsPending(true)
    try {
      const full = await queryClient.fetchQuery(playlistDetailQueryOptions(sourcePlaylistSlug))
      const videoIds = full.videos.map((item) => item.video.id)

      let hasCriticalError = false
      for (const videoId of videoIds) {
        try {
          await mutateAsync({ playlistSlug: targetSlug, videoId })
        } catch (err) {
          if (extractErrorCode(err) !== 'PLAYLIST_DUPLICATE_VIDEO') {
            hasCriticalError = true
            break
          }
        }
      }

      if (hasCriticalError) {
        push(t('common.error'), 'error')
        setIsPending(false)
        return
      }

      const targetPlaylist = playlists.find((p) => p.slug === targetSlug)
      const targetName = targetPlaylist ? getPlaylistDisplayName(targetPlaylist, t) : targetSlug
      push(t('toast.addedAllToPlaylist', { name: targetName }), 'success')
      onClose()
    } catch {
      push(t('common.error'), 'error')
      setIsPending(false)
    }
  }

  if (showCreate) {
    return <CreatePlaylistDialog onClose={() => setShowCreate(false)} />
  }

  return (
    <Dialog
      title={t('addAllToPlaylistDialog.title', { name: sourcePlaylistName })}
      onClose={onClose}
      disableEscapeWhenPending={isPending}
      dialogClassName={styles.dialog}
    >
      {targetPlaylists.length > 0 && (
        <SearchInput
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder={t('addAllToPlaylistDialog.searchPlaceholder')}
          ariaLabel={t('addAllToPlaylistDialog.searchAriaLabel')}
        />
      )}
      <div className={styles.listContainer}>
        {filteredPlaylists.length === 0 && (
          <div className={styles.emptyMessage}>
            {searchQuery.trim()
              ? t('addAllToPlaylistDialog.noSearchResults')
              : t('addAllToPlaylistDialog.noPlaylists')}
          </div>
        )}
        {filteredPlaylists.map((playlist) => (
          <PlaylistItem
            key={playlist.slug}
            playlist={playlist}
            isPending={isPending}
            onSelect={handleSelect}
          />
        ))}
      </div>
      <div className={styles.separator} />
      <Button
        className={styles.createPlaylist}
        variant="secondary"
        icon="add"
        onClick={() => setShowCreate(true)}
      >
        {t('playlistSelectorDialog.createLinkText')}
      </Button>
    </Dialog>
  )
}
