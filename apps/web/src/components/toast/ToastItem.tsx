import { useTranslation } from 'react-i18next'
import type { Toast } from '@/stores/toast.store'
import styles from './ToastItem.module.css'

interface ToastItemProps {
  toast: Toast
  onDismiss: (id: string) => void
}

export function ToastItem({ toast, onDismiss }: ToastItemProps) {
  const { t } = useTranslation()

  const className = [
    styles.toast,
    toast.type === 'error' ? styles.toastError : '',
    toast.isExiting ? styles.toastExiting : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div
      className={className}
      data-type={toast.type}
      data-exiting={toast.isExiting ? 'true' : undefined}
    >
      <span>{toast.message}</span>
      <button
        className={styles.closeButton}
        onClick={() => onDismiss(toast.id)}
        aria-label={t('toast.close')}
      >
        {t('toast.close')}
      </button>
    </div>
  )
}
