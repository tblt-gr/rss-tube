import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCreatePlaylist } from '@/api/playlists'
import { useFocusTrap } from '@/hooks/use-focus-trap'
import { useToastStore } from '@/stores/toast-store'
import { extractErrorCode } from '@/lib/extract-error-code'
import styles from './CreatePlaylistDialog.module.css'

interface CreatePlaylistDialogProps {
  onClose: () => void
}

export function CreatePlaylistDialog({ onClose }: CreatePlaylistDialogProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const [name, setName] = useState('')
  const { mutate, isPending, error } = useCreatePlaylist()
  const dialogRef = useFocusTrap()

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    mutate(
      { name: name.trim() },
      {
        onSuccess: (data) => {
          push(t('toast.playlistCreated', { name: data.name }))
          onClose()
        },
      },
    )
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <form
        ref={dialogRef as React.RefObject<HTMLFormElement>}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label={t('createPlaylistDialog.ariaLabel')}
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className={styles.title}>{t('createPlaylistDialog.title')}</div>
        <label className={styles.label} htmlFor="playlist-name">
          {t('createPlaylistDialog.nameLabel')}
        </label>
        <input
          id="playlist-name"
          className={styles.input}
          type="text"
          placeholder={t('createPlaylistDialog.namePlaceholder')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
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
          <button type="button" className={styles.cancelButton} onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            className={styles.submitButton}
            disabled={!name.trim() || isPending}
          >
            {isPending ? t('common.creating') : t('common.create')}
          </button>
        </div>
      </form>
    </div>
  )
}
