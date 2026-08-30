import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Channel } from '@shared/schemas/channel.schema.ts'
import { useUpdateChannel } from '@/api/channels.ts'
import { useCategories } from '@/api/categories.ts'
import { useToastStore } from '@/stores/toast-store.ts'
import { Dialog } from '@/components/ui/dialog/Dialog.tsx'
import { Input } from '@/components/ui/input/Input.tsx'
import { Checkbox } from '@/components/ui/checkbox/Checkbox.tsx'
import styles from '@/styles/ChannelDialog.module.css'

interface EditChannelDialogProps {
  channel: Channel
  onClose: () => void
}

export function EditChannelDialog({ channel, onClose }: EditChannelDialogProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const [name, setName] = useState(channel.name)
  const [avatarUrl, setAvatarUrl] = useState(channel.avatarUrl ?? '')
  const [bannerUrl, setBannerUrl] = useState(channel.bannerUrl ?? '')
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
        bannerUrl: bannerUrl.trim() || null,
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
        { label: t('common.cancel'), onClick: onClose },
        {
          label: isPending ? t('editChannelDialog.saving') : t('editChannelDialog.saveButton'),
          variant: 'primary',
          type: 'submit',
          form: 'edit-channel-form',
          disabled: !name.trim() || isPending,
        },
      ]}
    >
      <form id="edit-channel-form" className={styles.form} onSubmit={handleSubmit}>
        <Input
          id="edit-channel-name"
          label={t('editChannelDialog.nameLabel')}
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          bg="var(--bg-surface)"
          autoFocus
        />
        <Input
          id="edit-channel-avatar"
          label={t('editChannelDialog.avatarLabel')}
          type="text"
          value={avatarUrl}
          onChange={(e) => setAvatarUrl(e.target.value)}
          bg="var(--bg-surface)"
        />
        <Input
          id="edit-channel-banner"
          label={t('editChannelDialog.bannerLabel')}
          type="text"
          value={bannerUrl}
          onChange={(e) => setBannerUrl(e.target.value)}
          bg="var(--bg-surface)"
        />
        {categories.length > 0 && (
          <>
            <span className={styles.label}>{t('editChannelDialog.categoriesLabel')}</span>
            <ul className={styles.categoryList} role="list">
              {categories.map((category) => (
                <li key={category.id} className={styles.categoryRow}>
                  <Checkbox
                    label={category.name}
                    checked={selectedCategoryIds.has(category.id)}
                    onChange={() => toggleCategory(category.id)}
                    containerClassName={styles.categoryLabel}
                  />
                </li>
              ))}
            </ul>
          </>
        )}
      </form>
    </Dialog>
  )
}
