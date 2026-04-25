import { useCallback, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useDeletePlaylist } from '@/api/playlists'
import { useToastStore } from '@/stores/toast-store'
import { useFocusTrap } from '@/hooks/use-focus-trap'
import styles from './PlaylistDialog.module.css'

interface DeletePlaylistDialogProps {
  playlist: { slug: string; name: string }
  onClose: () => void
}

export function DeletePlaylistDialog({ playlist, onClose }: DeletePlaylistDialogProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { mutate, isPending } = useDeletePlaylist()
  const push = useToastStore((s) => s.push)
  const dialogRef = useFocusTrap() as React.RefObject<HTMLDialogElement>

  const handleClose = useCallback(() => onClose(), [onClose])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [handleClose])

  const handleDelete = () => {
    mutate(playlist.slug, {
      onSuccess: () => {
        push(t('toast.playlistDeleted'))
        handleClose()
        navigate('/')
      },
      onError: () => push(t('common.error'), 'error'),
    })
  }

  return createPortal(
    <div className={styles.overlay} onClick={handleClose} role="presentation">
      <dialog
        className={styles.dialog}
        ref={dialogRef}
        open
        aria-modal="true"
        aria-labelledby="delete-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.title} id="delete-dialog-title">
          {t('deletePlaylistDialog.title')}
        </div>
        <p className={styles.deleteConfirmText}>
          {t('deletePlaylistDialog.confirm', { name: playlist.name })}
        </p>
        <div className={styles.actions}>
          <button type="button" className={styles.cancelButton} onClick={handleClose}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            className={`${styles.submitButton} ${styles.deleteSubmitButton}`}
            onClick={handleDelete}
            disabled={isPending}
          >
            {isPending ? t('common.deleting') : t('common.delete')}
          </button>
        </div>
      </dialog>
    </div>,
    document.body,
  )
}
