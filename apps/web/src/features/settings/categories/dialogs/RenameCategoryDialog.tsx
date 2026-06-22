  import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Category } from '@shared/schemas/category.schema'
import { useUpdateCategory } from '@/api/categories'
import { useToastStore } from '@/stores/toast-store'
import { Dialog } from '@/components/ui/dialog/Dialog'
import { Input } from '@/components/ui/input/Input'

interface RenameCategoryDialogProps {
  category: Category
  onClose: () => void
}

export function RenameCategoryDialog({ category, onClose }: RenameCategoryDialogProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const [name, setName] = useState(category.name)
  const { mutate, isPending } = useUpdateCategory()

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
    <Dialog
      title={t('renameCategoryDialog.title')}
      onClose={onClose}
      disableEscapeWhenPending={isPending}
      buttons={[
        { label: t('common.cancel'), onClick: onClose, variant: 'ghost' },
        {
          label: isPending ? t('common.renaming') : t('common.rename'),
          variant: 'primary',
          type: 'submit',
          form: 'rename-category-form',
          disabled: !name.trim() || isPending,
        },
      ]}
    >
      <form id="rename-category-form" onSubmit={handleSubmit}>
        <Input
          id="rename-category-name"
          label={t('renameCategoryDialog.nameLabel')}
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          bg="var(--bg-elevated)"
          autoFocus
        />
      </form>
    </Dialog>
  )
}