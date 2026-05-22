import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useFocusTrap } from '@/hooks/use-focus-trap'
import styles from './DeleteFilterDialog.module.css'

interface DeleteFilterDialogProps {
  scope: 'global' | 'channel'
  isPending: boolean
  onClose: () => void
  onConfirm: () => void
}

export function DeleteFilterDialog({
  scope,
  isPending,
  onClose,
  onConfirm,
}: DeleteFilterDialogProps) {
  const { t } = useTranslation()
  const dialogRef = useFocusTrap()
  const titleKey =
    scope === 'global' ? 'deleteFilterDialog.globalTitle' : 'deleteFilterDialog.channelTitle'

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isPending) onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose, isPending])

  return (
    <div className={styles.overlay} onClick={isPending ? undefined : onClose}>
      <div
        ref={dialogRef as React.RefObject<HTMLDivElement>}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label={t(titleKey)}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.title}>{t(titleKey)}</div>
        <p className={styles.text}>{t('deleteFilterDialog.confirm')}</p>
        <div className={styles.actions}>
          <button type="button" className={styles.cancelButton} onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            className={styles.deleteButton}
            onClick={onConfirm}
            disabled={isPending}
          >
            {isPending ? t('common.deleting') : t('common.delete')}
          </button>
        </div>
      </div>
    </div>
  )
}
