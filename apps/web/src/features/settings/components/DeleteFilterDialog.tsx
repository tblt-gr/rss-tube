import { useTranslation } from 'react-i18next'
import { Dialog } from '@/components/ui/dialog/Dialog'
import styles from './DeleteFilterDialog.module.css'

interface DeleteFilterDialogProps {
  scope: 'global' | 'channel'
  isPending: boolean
  onClose: () => void
  onConfirm: () => void
}

export function DeleteFilterDialog({ scope, isPending, onClose, onConfirm }: DeleteFilterDialogProps) {
  const { t } = useTranslation()
  const titleKey =
    scope === 'global' ? 'deleteFilterDialog.globalTitle' : 'deleteFilterDialog.channelTitle'

  return (
    <Dialog
      title={t(titleKey)}
      onClose={onClose}
      disableEscapeWhenPending={isPending}
      disableOverlayClose={isPending}
      buttons={[
        { label: t('common.cancel'), onClick: onClose, variant: 'ghost' },
        {
          label: isPending ? t('common.deleting') : t('common.delete'),
          onClick: onConfirm,
          variant: 'danger',
          disabled: isPending,
        },
      ]}
    >
      <p className={styles.text}>{t('deleteFilterDialog.confirm')}</p>
    </Dialog>
  )
}
