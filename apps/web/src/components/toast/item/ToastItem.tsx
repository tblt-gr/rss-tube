import { useTranslation } from 'react-i18next'
import type { Toast } from '@/stores/toast-store'
import styles from './ToastItem.module.css'

interface ToastItemProps {
  toast: Toast
  onDismiss: (id: string) => void
}

export function ToastItem({ toast, onDismiss }: ToastItemProps) {
  const { t } = useTranslation()
  const handleActionClick = () => {
    toast.action?.onClick()
    onDismiss(toast.id)
  }

  const className = [
    styles.toast,
    toast.thumbnailUrl ? styles.toastWithThumb : '',
    toast.type === 'error' ? styles.toastError : '',
    toast.isExiting ? styles.toastExiting : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div
      className={className}
      role={toast.type === 'error' ? 'alert' : 'status'}
      data-type={toast.type}
      data-exiting={toast.isExiting ? 'true' : undefined}
    >
      {toast.thumbnailUrl && (
        <img className={styles.thumb} src={toast.thumbnailUrl} alt="" aria-hidden="true" />
      )}
      <span className={styles.message}>{toast.message}</span>
      <button
        className={styles.actionButton}
        onClick={toast.action ? handleActionClick : () => onDismiss(toast.id)}
      >
        {toast.action?.label ?? t('common.close')}
      </button>
    </div>
  )
}
