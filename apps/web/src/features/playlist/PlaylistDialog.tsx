import { useEffect, useState } from 'react'
import { useCreatePlaylist, useUpdatePlaylist } from '@/api/playlists'
import styles from './PlaylistDialog.module.css'

interface PlaylistDialogProps {
  onClose: () => void
  playlist?: { id: number; name: string } | null
}

export function PlaylistDialog({ onClose, playlist }: PlaylistDialogProps) {
  const [name, setName] = useState(playlist?.name ?? '')
  const { mutate: create, isPending: isCreating, error: createError } = useCreatePlaylist()
  const { mutate: update, isPending: isUpdating, error: updateError } = useUpdatePlaylist()

  const isEditing = !!playlist
  const isPending = isCreating || isUpdating
  const error = createError || updateError

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [onClose])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (isEditing) {
      update({ id: playlist.id, name }, { onSuccess: () => onClose() })
    } else {
      create({ name }, { onSuccess: () => onClose() })
    }
  }

  return (
    <div className={styles.overlay} onClick={onClose} role="presentation">
      <dialog
        className={styles.dialog}
        open
        aria-modal="true"
        aria-labelledby="playlist-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <form onSubmit={handleSubmit}>
          <div className={styles.title} id="playlist-dialog-title">
            {isEditing ? 'Renommer la playlist' : 'Créer une playlist'}
          </div>
          <input
            className={styles.input}
            type="text"
            placeholder="Nom de la playlist"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            aria-label="Nom de la playlist"
          />
          {error && <div className={styles.error}>{error.message}</div>}
          <div className={styles.actions}>
            <button type="button" className={styles.cancelButton} onClick={onClose}>
              Annuler
            </button>
            <button
              type="submit"
              className={styles.submitButton}
              disabled={!name.trim() || isPending}
            >
              {isPending ? '...' : isEditing ? 'Renommer' : 'Créer'}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  )
}
