import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Channel } from '@shared/schemas/channel.schema'
import { useDeleteChannel } from '@/api/channels'
import { useFocusTrap } from '@/hooks/use-focus-trap'
import { useToastStore } from '@/stores/toast-store'
import styles from './DeleteChannelDialog.module.css'

interface DeleteChannelDialogProps {
  channel: Channel
  onClose: () => void
}

export function DeleteChannelDialog({ channel, onClose }: DeleteChannelDialogProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const { mutate, isPending } = useDeleteChannel()
  const dialogRef = useFocusTrap()
  const [keepVideosInFeed, setKeepVideosInFeed] = useState(false)

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const handleConfirm = () => {
    mutate(
      { id: channel.id, keepVideosInFeed },
      {
        onSuccess: () => {
          push(t('toast.channelDeleted', { name: channel.name }))
          onClose()
        },
      },
    )
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        ref={dialogRef as React.RefObject<HTMLDivElement>}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label={t('deleteChannelDialog.title')}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.title}>{t('deleteChannelDialog.title')}</div>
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
        <div className={styles.actions}>
          <button type="button" className={styles.cancelButton} onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            className={styles.deleteButton}
            disabled={isPending}
            onClick={handleConfirm}
          >
            {isPending ? t('common.deleting') : t('common.delete')}
          </button>
        </div>
      </div>
    </div>
  )
}
