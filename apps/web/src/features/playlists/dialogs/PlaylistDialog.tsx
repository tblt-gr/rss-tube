import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useCreatePlaylist, useUpdatePlaylist } from '@/api/playlists'
import { useToastStore } from '@/stores/toast-store'
import { extractErrorCode } from '@/lib/extract-error-code'
import { useFocusTrap } from '@/hooks/use-focus-trap'
import styles from './PlaylistDialog.module.css'

interface PlaylistDialogProps {
  onClose: () => void
  onRenameSuccess?: (newSlug: string) => void
  playlist?: { slug: string; name: string } | null
}

export function PlaylistDialog({ onClose, onRenameSuccess, playlist }: PlaylistDialogProps) {
  const { t } = useTranslation()
  const [name, setName] = useState(playlist?.name ?? '')
  const { mutate: create, isPending: isCreating, error: createError } = useCreatePlaylist()
  const { mutate: update, isPending: isUpdating, error: updateError } = useUpdatePlaylist()
  const dialogRef = useFocusTrap() as React.RefObject<HTMLDialogElement>

  const push = useToastStore((s) => s.push)
  const isEditing = !!playlist
  const isPending = isCreating || isUpdating
  const error = createError || updateError

  const handleClose = useCallback(() => onClose(), [onClose])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [handleClose])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (isEditing) {
      update(
        { slug: playlist.slug, name },
        {
          onSuccess: (updated) => {
            push(t('toast.playlistRenamed', { name }))
            onRenameSuccess?.(updated.slug)
            handleClose()
          },
        },
      )
    } else {
      create(
        { name },
        {
          onSuccess: () => {
            push(t('toast.playlistCreated', { name }))
            handleClose()
          },
        },
      )
    }
  }

  return createPortal(
    <div className={styles.overlay} onClick={handleClose} role="presentation">
      <dialog
        className={styles.dialog}
        ref={dialogRef}
        open
        aria-modal="true"
        aria-labelledby="playlist-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <form onSubmit={handleSubmit}>
          <div className={styles.title} id="playlist-dialog-title">
            {isEditing ? t('playlistDialog.renameTitle') : t('playlistDialog.createTitle')}
          </div>
          <input
            className={styles.input}
            type="text"
            placeholder={t('playlistDialog.namePlaceholder')}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            aria-label={t('playlistDialog.nameAriaLabel')}
          />
          {error && (
            <div className={styles.error}>
              {(() => {
                const code = extractErrorCode(error)
                return t(`errors.${code ?? 'UNKNOWN'}`, { defaultValue: t('errors.UNKNOWN') })
              })()}
            </div>
          )}
          <div className={styles.actions}>
            <button type="button" className={styles.cancelButton} onClick={handleClose}>
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className={styles.submitButton}
              disabled={!name.trim() || isPending}
            >
              {isPending
                ? isEditing
                  ? t('common.renaming')
                  : t('common.creating')
                : isEditing
                  ? t('common.rename')
                  : t('common.create')}
            </button>
          </div>
        </form>
      </dialog>
    </div>,
    document.body,
  )
}
