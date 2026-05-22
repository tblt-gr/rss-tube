import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCreateCategory } from '@/api/categories'
import { useToastStore } from '@/stores/toast-store'
import { Dialog } from '@/components/ui/dialog/Dialog'
import styles from './CreateCategoryDialog.module.css'

interface CreateCategoryDialogProps {
  onClose: () => void
}

export function CreateCategoryDialog({ onClose }: CreateCategoryDialogProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const [name, setName] = useState('')
  const { mutate, isPending } = useCreateCategory()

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
    <Dialog
      title={t('createCategoryDialog.title')}
      onClose={onClose}
      disableEscapeWhenPending={isPending}
      buttons={[
        { label: t('common.cancel'), onClick: onClose, variant: 'ghost' },
        {
          label: isPending ? t('common.creating') : t('common.create'),
          variant: 'primary',
          type: 'submit',
          form: 'create-category-form',
          disabled: !name.trim() || isPending,
        },
      ]}
    >
      <form id="create-category-form" onSubmit={handleSubmit}>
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
      </form>
    </Dialog>
  )
}