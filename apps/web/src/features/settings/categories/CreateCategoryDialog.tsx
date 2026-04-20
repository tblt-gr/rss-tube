import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCreateCategory } from '@/api/categories'
import { useFocusTrap } from '@/hooks/use-focus-trap'
import { useToastStore } from '@/stores/toast-store'
import styles from './CreateCategoryDialog.module.css'

interface CreateCategoryDialogProps {
  onClose: () => void
}

export function CreateCategoryDialog({ onClose }: CreateCategoryDialogProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const [name, setName] = useState('')
  const { mutate, isPending } = useCreateCategory()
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
      { name: name.trim() },
      {
        onSuccess: (data) => {
          push(t('toast.categoryCreated', { name: data.name }))
          onClose()
        },
        onError: () => push(t('common.error'), 'error'),
      },
    )
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        ref={dialogRef as React.RefObject<HTMLDivElement>}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label={t('createCategoryDialog.ariaLabel')}
        onClick={(e) => e.stopPropagation()}
      >
        <form onSubmit={handleSubmit}>
          <div className={styles.title}>{t('createCategoryDialog.title')}</div>
          <label className={styles.label} htmlFor="create-category-name">
            {t('createCategoryDialog.nameLabel')}
          </label>
          <input
            id="create-category-name"
            className={styles.input}
            type="text"
            value={name}
            placeholder={t('createCategoryDialog.namePlaceholder')}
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
              {isPending ? t('common.creating') : t('common.create')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
