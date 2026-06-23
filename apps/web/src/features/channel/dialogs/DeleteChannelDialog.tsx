import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Channel } from '@shared/schemas/channel.schema.ts'
import { useDeleteChannel } from '@/api/channels.ts'
import { useToastStore } from '@/stores/toast-store.ts'
import { Dialog } from '@/components/ui/dialog/Dialog.tsx'
import styles from './DeleteChannelDialog.module.css'

interface DeleteChannelDialogProps {
  channel: Channel
  onClose: () => void
  onSuccess?: () => void
}

export function DeleteChannelDialog({ channel, onClose, onSuccess }: DeleteChannelDialogProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const { mutate, isPending } = useDeleteChannel()
  const [keepVideosInFeed, setKeepVideosInFeed] = useState(false)

  const handleConfirm = () => {
    mutate(
      { id: channel.id, keepVideosInFeed },
      {
        onSuccess: () => {
          push(t('toast.channelDeleted', { name: channel.name }))
          onClose()
          onSuccess?.()
        },
      },
    )
  }

  return (
    <Dialog
      title={t('deleteChannelDialog.title')}
      onClose={onClose}
      disableEscapeWhenPending={isPending}
      buttons={[
        { label: t('common.cancel'), onClick: onClose, variant: 'ghost' },
        {
          label: isPending ? t('common.deleting') : t('common.delete'),
          onClick: handleConfirm,
          variant: 'danger',
          disabled: isPending,
        },
      ]}
    >
      <p className={styles.text}>{t('deleteChannelDialog.confirm', { name: channel.name })}</p>
      <label className={styles.checkboxLabel} htmlFor="delete-channel-keep-videos">
        <input
          id="delete-channel-keep-videos"
          type="checkbox"
          checked={keepVideosInFeed}
          onChange={(e) => setKeepVideosInFeed(e.target.checked)}
        />
        {t('deleteChannelDialog.keepVideosInFeed')}
      </label>
    </Dialog>
  )
}
