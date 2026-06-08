import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Channel } from '@shared/schemas/channel.schema'
import { useUpdateChannel } from '@/api/channels'
import { useCategories } from '@/api/categories'
import { useToastStore } from '@/stores/toast-store'
import { Dialog } from '@/components/ui/dialog/Dialog'
import styles from './EditChannelDialog.module.css'

interface EditChannelDialogProps {
  channel: Channel
  onClose: () => void
}

export function EditChannelDialog({ channel, onClose }: EditChannelDialogProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const [name, setName] = useState(channel.name)
  const [avatarUrl, setAvatarUrl] = useState(channel.avatarUrl ?? '')
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<Set<number>>(
    new Set(channel.categoryIds),
  )
  const { mutate, isPending } = useUpdateChannel()
  const { data: categories = [] } = useCategories()

  const toggleCategory = (id: number) => {
    setSelectedCategoryIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    mutate(
      {
        id: channel.id,
        name: name.trim(),
        avatarUrl: avatarUrl.trim() || null,
        categoryIds: Array.from(selectedCategoryIds),
      },
      {
        onSuccess: (data) => {
          push(t('toast.channelUpdated', { name: data.name }))
          onClose()
        },
        onError: () => push(t('common.error'), 'error'),
      },
    )
  }

  return (
    <Dialog
      title={t('editChannelDialog.title')}
      onClose={onClose}
      disableEscapeWhenPending={isPending}
      buttons={[
        { label: t('common.cancel'), onClick: onClose, variant: 'ghost' },
        {
          label: isPending ? t('editChannelDialog.saving') : t('editChannelDialog.saveButton'),
          variant: 'primary',
          type: 'submit',
          form: 'edit-channel-form',
          disabled: !name.trim() || isPending,
        },
      ]}
    >
      <form id="edit-channel-form" onSubmit={handleSubmit}>
        <label className={styles.label} htmlFor="edit-channel-name">
          {t('editChannelDialog.nameLabel')}
        </label>
        <input
          id="edit-channel-name"
          className={styles.input}
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
        <label className={styles.label} htmlFor="edit-channel-avatar">
          {t('editChannelDialog.avatarLabel')}
        </label>
        <input
          id="edit-channel-avatar"
          className={styles.input}
          type="text"
          placeholder={t('editChannelDialog.avatarPlaceholder')}
          value={avatarUrl}
          onChange={(e) => setAvatarUrl(e.target.value)}
        />
        {categories.length > 0 && (
          <>
            <span className={styles.label}>{t('editChannelDialog.categoriesLabel')}</span>
            <ul className={styles.categoryList} role="list">
              {categories.map((category) => (
                <li key={category.id} className={styles.categoryRow}>
                  <label className={styles.categoryLabel}>
                    <input
                      type="checkbox"
                      className={styles.checkbox}
                      checked={selectedCategoryIds.has(category.id)}
                      onChange={() => toggleCategory(category.id)}
                    />
                    <span>{category.name}</span>
                  </label>
                </li>
              ))}
            </ul>
          </>
        )}
      </form>
    </Dialog>
  )
}
