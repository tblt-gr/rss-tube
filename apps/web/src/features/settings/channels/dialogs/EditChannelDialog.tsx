import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Channel } from '@shared/schemas/channel.schema'
import { useCategories } from '@/api/categories'
import { useUpdateChannel } from '@/api/channels'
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
  const [categoryId, setCategoryId] = useState<number | null>(channel.categoryId)
  const { mutate, isPending } = useUpdateChannel()
  const { data: categories } = useCategories()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    mutate(
      {
        id: channel.id,
        name: name.trim(),
        avatarUrl: avatarUrl.trim() || null,
        categoryId,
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

  const hasCategories = categories && categories.length > 0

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
        <label className={styles.label} htmlFor="edit-channel-category">
          {t('editChannelDialog.categoryLabel')}
        </label>
        {hasCategories ? (
          <select
            id="edit-channel-category"
            className={styles.select}
            value={categoryId ?? ''}
            onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">{t('editChannelDialog.noCategory')}</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        ) : (
          <select
            id="edit-channel-category"
            className={styles.select}
            disabled
            value=""
            onChange={() => undefined}
          >
            <option value="">{t('editChannelDialog.noCategoriesYet')}</option>
          </select>
        )}
      </form>
    </Dialog>
  )
}