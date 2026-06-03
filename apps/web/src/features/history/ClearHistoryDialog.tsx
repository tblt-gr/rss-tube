import { useTranslation } from 'react-i18next'
import { Dialog } from '@/components/ui/dialog/Dialog'
import { useClearHistory } from '@/api/history'
import { useToastStore } from '@/stores/toast-store'

interface ClearHistoryDialogProps {
  onClose: () => void
}

export function ClearHistoryDialog({ onClose }: ClearHistoryDialogProps) {
  const { t } = useTranslation()
  const { mutate, isPending } = useClearHistory()
  const push = useToastStore((s) => s.push)

  const handleConfirm = () => {
    mutate(undefined, {
      onSuccess: () => {
        push(t('toast.historyCleared'))
        onClose()
      },
      onError: () => push(t('common.error'), 'error'),
    })
  }

  return (
    <Dialog
      title={t('clearHistoryDialog.title')}
      ariaLabel={t('clearHistoryDialog.ariaLabel')}
      onClose={onClose}
      disableEscapeWhenPending={isPending}
      buttons={[
        { label: t('common.cancel'), onClick: onClose, variant: 'ghost' },
        {
          label: isPending ? t('common.deleting') : t('common.confirm'),
          onClick: handleConfirm,
          variant: 'danger',
          disabled: isPending,
        },
      ]}
    >
      <p>{t('clearHistoryDialog.confirm')}</p>
    </Dialog>
  )
}
