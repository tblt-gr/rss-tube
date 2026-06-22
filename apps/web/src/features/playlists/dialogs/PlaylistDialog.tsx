import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCreatePlaylist, useUpdatePlaylist } from '@/api/playlists'
import { useToastStore } from '@/stores/toast-store'
import { extractErrorCode } from '@/lib/extract-error-code'
import { Dialog } from '@/components/ui/dialog/Dialog'
import { Input } from '@/components/ui/input/Input'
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

  const push = useToastStore((s) => s.push)
  const isEditing = !!playlist
  const isPending = isCreating || isUpdating
  const error = createError || updateError

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (isEditing) {
      update(
        { slug: playlist.slug, name },
        {
          onSuccess: (updated) => {
            push(t('toast.playlistRenamed', { name }))
            onRenameSuccess?.(updated.slug)
            onClose()
          },
        },
      )
    } else {
      create(
        { name },
        {
          onSuccess: () => {
            push(t('toast.playlistCreated', { name }))
            onClose()
          },
        },
      )
    }
  }

  const submitLabel = isPending
    ? isEditing
      ? t('common.renaming')
      : t('common.creating')
    : isEditing
      ? t('common.rename')
      : t('common.create')

  return (
    <Dialog
      title={isEditing ? t('playlistDialog.renameTitle') : t('playlistDialog.createTitle')}
      onClose={onClose}
      buttons={[
        { label: t('common.cancel'), onClick: onClose, variant: 'ghost' },
        {
          label: submitLabel,
          variant: 'primary',
          type: 'submit',
          form: 'playlist-dialog-form',
          disabled: !name.trim() || isPending,
        },
      ]}
    >
      <form id="playlist-dialog-form" onSubmit={handleSubmit}>
        <Input
          id="playlist-dialog-name"
          label={t('playlistDialog.namePlaceholder')}
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          bg="var(--bg-elevated)"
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
