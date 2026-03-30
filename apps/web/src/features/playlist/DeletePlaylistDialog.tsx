import { useCallback, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useDeletePlaylist } from '@/api/playlists'
import { useToastStore } from '@/stores/toast.store'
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
  const dialogRef = useRef<HTMLDialogElement>(null)
  const previouslyFocusedRef = useRef<HTMLElement | null>(null)

  const handleClose = useCallback(() => {
    previouslyFocusedRef.current?.focus()
    onClose()
  }, [onClose])

  useEffect(() => {
    previouslyFocusedRef.current = document.activeElement as HTMLElement
  }, [])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    const focusableSelector =
      'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose()
        return
      }
      if (e.key !== 'Tab') return

      const focusable = dialog.querySelectorAll<HTMLElement>(focusableSelector)
      if (focusable.length === 0) return

      const first = focusable[0]
      const last = focusable[focusable.length - 1]

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [handleClose])

  const handleDelete = () => {
    mutate(playlist.id, {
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
        <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: '20px' }}>
          {t('deletePlaylistDialog.confirm', { name: playlist.name })}
        </p>
        <div className={styles.actions}>
          <button type="button" className={styles.cancelButton} onClick={handleClose}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            className={styles.submitButton}
            onClick={handleDelete}
            disabled={isPending}
            style={{ color: 'var(--accent-red)' }}
          >
            {isPending ? t('common.deleting') : t('common.delete')}
          </button>
        </div>
      </dialog>
    </div>,
    document.body,
  )
}
