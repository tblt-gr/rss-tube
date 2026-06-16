import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlaylists, useAddVideoToPlaylist } from '@/api/playlists'
import { ApiError } from '@/lib/api'
import { useToastStore } from '@/stores/toast-store'
import { getPlaylistDisplayName } from '@/lib/playlist-display-name'
import { compareTextInsensitive } from '@/lib/text-sort'
import { Icon } from '@/components/ui/icon/Icon'
import type { Video } from '@shared/schemas/video.schema'
import { Dialog } from '@/components/ui/dialog/Dialog'
import { CreatePlaylistDialog } from './CreatePlaylistDialog'
import styles from './PlaylistSelectorDialog.module.css'

interface QueuePlaylistSelectorDialogProps {
  queue: Video[]
  onClose: () => void
}

export function QueuePlaylistSelectorDialog({ queue, onClose }: QueuePlaylistSelectorDialogProps) {
  const { t } = useTranslation()
  const { data: rawPlaylists = [] } = usePlaylists()
  const playlists = useMemo(
    () =>
      [...rawPlaylists].sort((a, b) =>
        compareTextInsensitive(getPlaylistDisplayName(a, t), getPlaylistDisplayName(b, t)),
      ),
    [rawPlaylists, t],
  )
  const { mutateAsync: addVideo } = useAddVideoToPlaylist()
  const push = useToastStore((s) => s.push)
  const [pendingSlug, setPendingSlug] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)

  const handleSelect = async (playlistSlug: string) => {
    if (pendingSlug !== null) return
    setPendingSlug(playlistSlug)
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
    } finally {
      setPendingSlug(null)
    }
  }

  if (showCreate) {
    return <CreatePlaylistDialog onClose={() => setShowCreate(false)} />
  }

  return (
    <Dialog
      title={t('playlistSelectorDialog.title')}
      onClose={onClose}
      dialogClassName={styles.selectorDialog}
    >
      <div className={styles.listContainer}>
        {playlists.length === 0 && (
          <div className={styles.emptyMessage}>{t('playlistSelectorDialog.noPlaylists')}</div>
        )}
        {playlists.map((playlist) => (
          <button
            key={playlist.slug}
            className={styles.playlistItem}
            onClick={() => handleSelect(playlist.slug)}
            disabled={pendingSlug !== null}
            aria-label={t('playlistSelectorDialog.addAriaLabel', {
              title: t('player.queue'),
              name: getPlaylistDisplayName(playlist, t),
            })}
          >
            <span className={styles.playlistName}>{getPlaylistDisplayName(playlist, t)}</span>
          </button>
        ))}
      </div>

      <div className={styles.separator} />

      <button
        className={styles.createLink}
        onClick={() => setShowCreate(true)}
        aria-label={t('playlistSelectorDialog.createLinkAriaLabel')}
      >
        <Icon name="add-circle" aria-hidden />
        {t('playlistSelectorDialog.createLinkText')}
      </button>

      <div className={styles.actions}>
        <button className={styles.closeButton} onClick={onClose}>
          {t('common.close')}
        </button>
      </div>
    </Dialog>
  )
}
