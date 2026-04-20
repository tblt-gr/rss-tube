import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import type { Category } from '@shared/schemas/category.schema'
import { useDeleteCategory } from '@/api/categories'
import { useFocusTrap } from '@/hooks/use-focus-trap'
import { useToastStore } from '@/stores/toast-store'
import styles from './DeleteCategoryDialog.module.css'

interface DeleteCategoryDialogProps {
  category: Category
  onClose: () => void
}

export function DeleteCategoryDialog({ category, onClose }: DeleteCategoryDialogProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const { mutate, isPending } = useDeleteCategory()
  const dialogRef = useFocusTrap()

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isPending) onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose, isPending])

  const handleConfirm = () => {
    mutate(category.id, {
      onSuccess: () => {
        push(t('toast.categoryDeleted', { name: category.name }))
        onClose()
      },
      onError: () => push(t('common.error'), 'error'),
    })
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        ref={dialogRef as React.RefObject<HTMLDivElement>}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label={t('deleteCategoryDialog.title')}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.title}>{t('deleteCategoryDialog.title')}</div>
        <p className={styles.text}>
          {t('deleteCategoryDialog.confirm', { name: category.name })}
        </p>
        <div className={styles.actions}>
          <button type="button" className={styles.cancelButton} onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            className={styles.deleteButton}
            disabled={isPending}
            onClick={handleConfirm}
          >
            {isPending ? t('common.deleting') : t('common.delete')}
          </button>
        </div>
      </div>
    </div>
  )
}
