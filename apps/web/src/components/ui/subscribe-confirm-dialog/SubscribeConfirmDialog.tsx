import { useCallback, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { Trans, useTranslation } from 'react-i18next'
import { useCreateChannel } from '@/api/channels'
import { useToastStore } from '@/stores/toast-store'
import { useFocusTrap } from '@/hooks/use-focus-trap'
import styles from './SubscribeConfirmDialog.module.css'

const YOUTUBE_RSS_PREFIX = 'https://www.youtube.com/feeds/videos.xml?channel_id='

interface SubscribeConfirmDialogProps {
  channelName: string
  channelYoutubeId: string
  onClose: () => void
}

export function SubscribeConfirmDialog({ channelName, channelYoutubeId, onClose }: SubscribeConfirmDialogProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { mutate, isPending } = useCreateChannel()
  const push = useToastStore((s) => s.push)
  const dialogRef = useFocusTrap() as React.RefObject<HTMLDialogElement>

  const handleClose = useCallback(() => {
    if (!isPending) onClose()
  }, [onClose, isPending])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [handleClose])

  const handleConfirm = () => {
    mutate(
      { rssUrl: `${YOUTUBE_RSS_PREFIX}${channelYoutubeId}` },
      {
        onSuccess: (data) => {
          push(t('toast.channelAdded', { name: data.name }))
          onClose()
          navigate(`/channel/${channelYoutubeId}`)
        },
        onError: () => push(t('common.error'), 'error'),
      },
    )
  }

  return createPortal(
    <div className={styles.overlay} onClick={handleClose} role="presentation">
      <dialog
        className={styles.dialog}
        ref={dialogRef}
        open
        aria-modal="true"
        aria-labelledby="subscribe-confirm-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.title} id="subscribe-confirm-title">
          {t('subscribeConfirmDialog.title')}
        </div>
        <p className={styles.message}>
          <Trans
            i18nKey="subscribeConfirmDialog.message"
            values={{ channelName }}
            components={{
              channelLink: (
                <a
                  href={`https://www.youtube.com/channel/${channelYoutubeId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.channelLink}
                />
              ),
            }}
          />
        </p>
        <div className={styles.actions}>
          <button type="button" className={styles.cancelButton} onClick={handleClose} disabled={isPending}>
            {t('subscribeConfirmDialog.cancel')}
          </button>
          <button type="button" className={styles.confirmButton} onClick={handleConfirm} disabled={isPending}>
            {t('subscribeConfirmDialog.confirm')}
          </button>
        </div>
      </dialog>
    </div>,
    document.body,
  )
}
