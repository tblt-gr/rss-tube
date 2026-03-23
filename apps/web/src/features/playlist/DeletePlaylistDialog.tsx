import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDeletePlaylist } from '@/api/playlists'
import styles from './PlaylistDialog.module.css'

interface DeletePlaylistDialogProps {
  playlist: { id: number; name: string }
  onClose: () => void
}

export function DeletePlaylistDialog({ playlist, onClose }: DeletePlaylistDialogProps) {
  const navigate = useNavigate()
  const { mutate, isPending } = useDeletePlaylist()

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [onClose])

  const handleDelete = () => {
    mutate(playlist.id, {
      onSuccess: () => {
        onClose()
        navigate('/')
      },
    })
  }

  return (
    <div className={styles.overlay} onClick={onClose} role="presentation">
      <dialog
        className={styles.dialog}
        open
        aria-modal="true"
        aria-labelledby="delete-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.title} id="delete-dialog-title">
          Supprimer la playlist
        </div>
        <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: '20px' }}>
          Voulez-vous vraiment supprimer &laquo;&nbsp;{playlist.name}&nbsp;&raquo;&nbsp;?
          Les vidéos ne seront pas supprimées.
        </p>
        <div className={styles.actions}>
          <button type="button" className={styles.cancelButton} onClick={onClose}>
            Annuler
          </button>
          <button
            type="button"
            className={styles.submitButton}
            onClick={handleDelete}
            disabled={isPending}
            style={{ color: 'var(--accent-red)' }}
          >
            {isPending ? '...' : 'Supprimer'}
          </button>
        </div>
      </dialog>
    </div>
  )
}
