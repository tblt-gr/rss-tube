import { useMemo, useEffect, useState } from 'react'
import { usePlaylists, useAddVideoToPlaylist, usePlaylistsContainingVideo } from '@/api/playlists'
import { useFocusTrap } from '@/hooks/useFocusTrap'
import { CreatePlaylistDialog } from './CreatePlaylistDialog'
import styles from './PlaylistSelectorDialog.module.css'

interface PlaylistSelectorDialogProps {
  videoId: number
  videoTitle: string
  onClose: () => void
}

export function PlaylistSelectorDialog({
  videoId,
  videoTitle,
  onClose,
}: PlaylistSelectorDialogProps) {
  const { data: playlists = [] } = usePlaylists()
  const { mutate: addVideo, isPending } = useAddVideoToPlaylist()
  const { data: alreadyInIds = [] } = usePlaylistsContainingVideo(videoId)
  const alreadyInSet = useMemo(() => new Set(alreadyInIds), [alreadyInIds])
  const [addedIds, setAddedIds] = useState<Set<number>>(new Set())
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const dialogRef = useFocusTrap()

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showCreate) {
          setShowCreate(false)
        } else {
          onClose()
        }
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose, showCreate])

  const handleAdd = (playlistId: number) => {
    if (addedIds.has(playlistId) || alreadyInSet.has(playlistId) || isPending) return

    setErrorMessage(null)
    addVideo(
      { playlistId, videoId },
      {
        onSuccess: () => {
          setAddedIds((prev) => new Set([...prev, playlistId]))
        },
        onError: (error) => {
          if (error.message.includes('already')) {
            setAddedIds((prev) => new Set([...prev, playlistId]))
          } else {
            setErrorMessage(error.message)
          }
        },
      },
    )
  }

  if (showCreate) {
    return <CreatePlaylistDialog onClose={() => setShowCreate(false)} />
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        ref={dialogRef as React.RefObject<HTMLDivElement>}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label="Enregistrer dans une playlist"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.title}>Enregistrer dans...</div>

        <div className={styles.listContainer}>
          {playlists.length === 0 && (
            <div className={styles.emptyMessage}>Aucune playlist</div>
          )}
          {playlists.map((playlist) => {
            const isAdded = addedIds.has(playlist.id)
            const isAlreadyIn = alreadyInSet.has(playlist.id)
            const itemClassName = [
              styles.playlistItem,
              isAdded ? styles.playlistItemDisabled : '',
              isAlreadyIn && !isAdded ? styles.playlistItemAlreadyIn : '',
            ]
              .filter(Boolean)
              .join(' ')
            return (
              <button
                key={playlist.id}
                className={itemClassName}
                onClick={() => handleAdd(playlist.id)}
                disabled={isAdded || isAlreadyIn || isPending}
                aria-label={
                  isAdded
                    ? `"${videoTitle}" a ete ajoute a la playlist "${playlist.name}"`
                    : isAlreadyIn
                      ? `"${videoTitle}" est deja dans la playlist "${playlist.name}"`
                      : `Ajouter "${videoTitle}" a la playlist "${playlist.name}"`
                }
              >
                <span
                  className={`${styles.checkbox}${isAdded ? ` ${styles.checkboxChecked}` : ''}`}
                >
                  {isAdded && (
                    <svg viewBox="0 0 24 24" fill="currentColor">
                      <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
                    </svg>
                  )}
                </span>
                <span className={styles.playlistName}>{playlist.name}</span>
                {isAdded && <span className={styles.alreadyIn}>Ajoutee</span>}
                {isAlreadyIn && !isAdded && (
                  <span className={styles.alreadyIn}>Deja ajoutee</span>
                )}
              </button>
            )
          })}
        </div>

        {errorMessage && (
          <div style={{ color: 'var(--accent-red)', fontSize: 'var(--font-size-sm)', marginTop: 'var(--spacing-sm)' }}>
            {errorMessage}
          </div>
        )}

        <div className={styles.separator} />

        <button
          className={styles.createLink}
          onClick={() => setShowCreate(true)}
          aria-label="Creer une nouvelle playlist"
        >
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M17,13h-4v4h-2v-4H7v-2h4V7h2v4h4V13z M12,3c-4.96,0-9,4.04-9,9s4.04,9,9,9c4.96,0,9-4.04,9-9S16.96,3,12,3 M12,2 c5.52,0,10,4.48,10,10s-4.48,10-10,10C6.48,22,2,17.52,2,12S6.48,2,12,2L12,2z" />
          </svg>
          Creer une playlist
        </button>

        <div className={styles.actions}>
          <button className={styles.closeButton} onClick={onClose}>
            Fermer
          </button>
        </div>
      </div>
    </div>
  )
}
