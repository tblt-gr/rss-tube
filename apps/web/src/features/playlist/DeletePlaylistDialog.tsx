import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useDeletePlaylist } from '@/api/playlists'
import { useToastStore } from '@/stores/toast.store'
import { useFocusTrap } from '@/hooks/useFocusTrap'
import styles from './PlaylistDialog.module.css'

interface DeletePlaylistDialogProps {
  playlist: { id: number; name: string }
  onClose: () => void
}

export function DeletePlaylistDialog({ playlist, onClose }: DeletePlaylistDialogProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { mutate, isPending } = useDeletePlaylist()
  const push = useToastStore((s) => s.push)
  const dialogRef = useFocusTrap()

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const handleDelete = () => {
    mutate(playlist.id, {
      onSuccess: () => {
        push(t('toast.playlistDeleted'))
        onClose()
        navigate('/')
      },
    })
  }

  return createPortal(
    <div className={styles.overlay} onClick={onClose} role="presentation">
      <dialog
        className={styles.dialog}
        ref={dialogRef as React.RefObject<HTMLDialogElement>}
        open
        aria-modal="true"
        aria-labelledby="delete-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.title} id="delete-dialog-title">
          {t('deletePlaylistDialog.title')}
        </div>
        <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: '20px' }}>
          {t('deletePlaylistDialog.confirm', { name: playlist.name })}
        </p>
        <div className={styles.actions}>
          <button type="button" className={styles.cancelButton} onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            className={styles.submitButton}
            onClick={handleDelete}
            disabled={isPending}
            style={{ color: 'var(--accent-red)' }}
          >
            {isPending ? '...' : t('common.delete')}
          </button>
        </div>
      </dialog>
    </div>,
    document.body,
  )
}
