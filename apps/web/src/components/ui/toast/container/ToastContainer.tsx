import { createPortal } from 'react-dom'
import { useToastStore } from '@/stores/toast-store'
import { ToastItem } from '@/components/ui/toast/item/ToastItem'
import styles from './ToastContainer.module.css'

const MAX_VISIBLE_TOASTS = 5

export function ToastContainer() {
  const { toasts, dismiss } = useToastStore()

  const visibleToasts = toasts.slice(-MAX_VISIBLE_TOASTS)

  const content = (
    <div className={styles.container} aria-live="polite" aria-atomic="false">
      {visibleToasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
      ))}
    </div>
  )

  return createPortal(content, document.body)
}
