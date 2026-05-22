 import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCreatePlaylist } from '@/api/playlists'
import { useToastStore } from '@/stores/toast-store'
import { extractErrorCode } from '@/lib/extract-error-code'
import { Dialog } from '@/components/ui/dialog/Dialog'
import styles from './CreatePlaylistDialog.module.css'

interface CreatePlaylistDialogProps {
  onClose: () => void
}

export function CreatePlaylistDialog({ onClose }: CreatePlaylistDialogProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const [name, setName] = useState('')
  const { mutate, isPending, error } = useCreatePlaylist()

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
    <Dialog
      title={t('createPlaylistDialog.title')}
      onClose={onClose}
      buttons={[
        { label: t('common.cancel'), onClick: onClose, variant: 'ghost' },
        {
          label: isPending ? t('common.creating') : t('common.create'),
          variant: 'primary',
          type: 'submit',
          form: 'create-playlist-form',
          disabled: !name.trim() || isPending,
        },
      ]}
    >
      <form id="create-playlist-form" onSubmit={handleSubmit}>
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
      </form>
    </Dialog>
  )
}