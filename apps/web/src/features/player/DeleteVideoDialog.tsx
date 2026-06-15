import { useTranslation } from 'react-i18next'
import { Dialog } from '@/components/ui/dialog/Dialog'
import { useDeleteVideo } from '@/api/videos'
import { useToastStore } from '@/stores/toast-store'

interface DeleteVideoDialogProps {
  videoId: number
  videoTitle?: string
  videoThumbnailUrl?: string
  onClose: () => void
  onSuccess: () => void
}

export function DeleteVideoDialog({ videoId, videoTitle, videoThumbnailUrl, onClose, onSuccess }: DeleteVideoDialogProps) {
  const { t } = useTranslation()
  const { mutate, isPending } = useDeleteVideo()
  const push = useToastStore((s) => s.push)

  const handleConfirm = () => {
    mutate(videoId, {
      onSuccess: () => {
        push(t('toast.videoDeleted'), 'success', videoThumbnailUrl, videoTitle)
        onSuccess()
      },
      onError: () => push(t('common.error'), 'error'),
    })
  }

  return (
    <Dialog
      title={t('deleteVideoDialog.title')}
      ariaLabel={t('deleteVideoDialog.ariaLabel')}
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
      <p>{t('deleteVideoDialog.confirm')}</p>
    </Dialog>
  )
}
