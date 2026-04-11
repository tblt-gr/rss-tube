import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Channel } from '@shared/schemas/channel.schema'
import { useUpdateChannel } from '@/api/channels'
import { useFocusTrap } from '@/hooks/use-focus-trap'
import { useToastStore } from '@/stores/toast-store'
import styles from './EditChannelDialog.module.css'

interface EditChannelDialogProps {
  channel: Channel
  onClose: () => void
}

export function EditChannelDialog({ channel, onClose }: EditChannelDialogProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const [name, setName] = useState(channel.name)
  const [avatarUrl, setAvatarUrl] = useState(channel.avatarUrl ?? '')
  const { mutate, isPending } = useUpdateChannel()
  const dialogRef = useFocusTrap()

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isPending) onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose, isPending])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    mutate(
      {
        id: channel.id,
        name: name.trim(),
        avatarUrl: avatarUrl.trim() || null,
      },
      {
        onSuccess: (data) => {
          push(t('toast.channelUpdated', { name: data.name }))
          onClose()
        },
        onError: () => push(t('common.error'), 'error'),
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
        aria-label={t('editChannelDialog.title')}
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className={styles.title}>{t('editChannelDialog.title')}</div>
        <label className={styles.label} htmlFor="edit-channel-name">
          {t('editChannelDialog.nameLabel')}
        </label>
        <input
          id="edit-channel-name"
          className={styles.input}
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
        <label className={styles.label} htmlFor="edit-channel-avatar">
          {t('editChannelDialog.avatarLabel')}
        </label>
        <input
          id="edit-channel-avatar"
          className={styles.input}
          type="text"
          placeholder={t('editChannelDialog.avatarPlaceholder')}
          value={avatarUrl}
          onChange={(e) => setAvatarUrl(e.target.value)}
        />
        <div className={styles.actions}>
          <button type="button" className={styles.cancelButton} onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            className={styles.submitButton}
            disabled={!name.trim() || isPending}
          >
            {isPending ? t('editChannelDialog.saving') : t('editChannelDialog.saveButton')}
          </button>
        </div>
      </form>
    </div>
  )
}
