import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Channel } from '@shared/schemas/channel.schema'
import { useUpdateChannel } from '@/api/channels'
import { useToastStore } from '@/stores/toast-store'
import { Dialog } from '@/components/ui/dialog/Dialog'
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
    <Dialog
      title={t('editChannelDialog.title')}
      onClose={onClose}
      disableEscapeWhenPending={isPending}
      buttons={[
        { label: t('common.cancel'), onClick: onClose, variant: 'ghost' },
        {
          label: isPending ? t('editChannelDialog.saving') : t('editChannelDialog.saveButton'),
          variant: 'primary',
          type: 'submit',
          form: 'edit-channel-form',
          disabled: !name.trim() || isPending,
        },
      ]}
    >
      <form id="edit-channel-form" onSubmit={handleSubmit}>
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
      </form>
    </Dialog>
  )
}