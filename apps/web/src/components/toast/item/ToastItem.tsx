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
    toast.title ? styles.toastWithTitle : '',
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
      <div className={styles.textContent}>
        {toast.title && <span className={styles.title}>{toast.title}</span>}
        <span className={styles.message}>{toast.message}</span>
      </div>
      <button
        className={styles.actionButton}
        onClick={toast.action ? handleActionClick : () => onDismiss(toast.id)}
      >
        {toast.action?.label ?? t('common.close')}
      </button>
    </div>
  )
}
