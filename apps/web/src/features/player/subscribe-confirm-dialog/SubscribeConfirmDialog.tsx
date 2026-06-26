import { useNavigate } from 'react-router-dom'
import { Trans, useTranslation } from 'react-i18next'
import { useCreateChannel } from '@/api/channels'
import { PLAYER_STATE, usePlayerStore } from '@/stores/player-store'
import { useToastStore } from '@/stores/toast-store'
import { Dialog } from '@/components/ui/dialog/Dialog'
import styles from './SubscribeConfirmDialog.module.css'

interface SubscribeConfirmDialogProps {
  channelName: string
  channelYoutubeId: string
  onClose: () => void
}

export function SubscribeConfirmDialog({
  channelName,
  channelYoutubeId,
  onClose,
}: SubscribeConfirmDialogProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { mutate, isPending } = useCreateChannel()
  const push = useToastStore((s) => s.push)

  const handleConfirm = () => {
    mutate(
      { input: channelYoutubeId, categoryIds: [] },
      {
        onSuccess: (data) => {
          push(t('toast.channelAdded', { name: data.name }))
          const { playerState, minimize } = usePlayerStore.getState()
          if (playerState === PLAYER_STATE.FULLSCREEN) minimize()
          onClose()
          navigate(`/channel/${channelYoutubeId}`)
        },
        onError: () => push(t('common.error'), 'error'),
      },
    )
  }

  return (
    <Dialog
      title={t('subscribeConfirmDialog.title')}
      onClose={onClose}
      dialogClassName={styles.subscribeDialog}
      disableEscapeWhenPending={isPending}
      disableOverlayClose={isPending}
      buttons={[
        {
          label: t('subscribeConfirmDialog.cancel'),
          onClick: onClose,
          disabled: isPending,
        },
        {
          label: t('subscribeConfirmDialog.confirm'),
          onClick: handleConfirm,
          variant: 'primary',
          disabled: isPending,
        },
      ]}
    >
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
    </Dialog>
  )
}
