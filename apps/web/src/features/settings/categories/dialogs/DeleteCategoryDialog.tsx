import { useTranslation } from 'react-i18next'
import type { Category } from '@shared/schemas/category.schema'
import { useDeleteCategory } from '@/api/categories'
import { useToastStore } from '@/stores/toast-store'
import { Dialog } from '@/components/ui/dialog/Dialog'
import styles from './DeleteCategoryDialog.module.css'

interface DeleteCategoryDialogProps {
  category: Category
  onClose: () => void
}

export function DeleteCategoryDialog({ category, onClose }: DeleteCategoryDialogProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const { mutate, isPending } = useDeleteCategory()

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
    <Dialog
      title={t('deleteCategoryDialog.title')}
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
      <p className={styles.text}>{t('deleteCategoryDialog.confirm', { name: category.name })}</p>
    </Dialog>
  )
}