import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Category } from '@shared/schemas/category.schema'
import { useUpdateCategory } from '@/api/categories'
import { useFocusTrap } from '@/hooks/use-focus-trap'
import { useToastStore } from '@/stores/toast-store'
import styles from './RenameCategoryDialog.module.css'

interface RenameCategoryDialogProps {
  category: Category
  onClose: () => void
}

export function RenameCategoryDialog({ category, onClose }: RenameCategoryDialogProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const [name, setName] = useState(category.name)
  const { mutate, isPending } = useUpdateCategory()
  const dialogRef = useFocusTrap()

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isPending) onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose, isPending])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    mutate(
      { id: category.id, name: name.trim() },
      {
        onSuccess: (data) => {
          push(t('toast.categoryRenamed', { name: data.name }))
          onClose()
        },
        onError: () => push(t('common.error'), 'error'),
      },
    )
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <form
        ref={dialogRef as React.RefObject<HTMLFormElement>}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label={t('renameCategoryDialog.ariaLabel')}
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className={styles.title}>{t('renameCategoryDialog.title')}</div>
        <label className={styles.label} htmlFor="rename-category-name">
          {t('renameCategoryDialog.nameLabel')}
        </label>
        <input
          id="rename-category-name"
          className={styles.input}
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
        <div className={styles.actions}>
          <button type="button" className={styles.cancelButton} onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            className={styles.submitButton}
            disabled={!name.trim() || isPending}
          >
            {isPending ? t('common.renaming') : t('common.rename')}
          </button>
        </div>
      </form>
    </div>
  )
}
