import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Category } from '@shared/schemas/category.schema'
import { useChannels } from '@/api/channels'
import { useSetCategoryChannels } from '@/api/categories'
import { useFocusTrap } from '@/hooks/use-focus-trap'
import { useToastStore } from '@/stores/toast-store'
import { ChannelAvatar } from '@/components/ui/channel-avatar/ChannelAvatar'
import styles from './ManageCategoryChannelsDialog.module.css'

interface ManageCategoryChannelsDialogProps {
  category: Category
  onClose: () => void
}

export function ManageCategoryChannelsDialog({
  category,
  onClose,
}: ManageCategoryChannelsDialogProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const { data: channels = [] } = useChannels()
  const { mutate, isPending } = useSetCategoryChannels()
  const dialogRef = useFocusTrap()

  const [checkedIds, setCheckedIds] = useState<Set<number>>(new Set())

  useEffect(() => {
    setCheckedIds(new Set(channels.filter((c) => c.categoryId === category.id).map((c) => c.id)))
  }, [channels, category.id])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isPending) onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose, isPending])

  const toggle = (id: number) => {
    setCheckedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const handleSave = () => {
    mutate(
      { id: category.id, channelIds: Array.from(checkedIds) },
      {
        onSuccess: () => {
          push(t('toast.categoryChannelsSaved'))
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
        aria-label={t('manageCategoryChannelsDialog.ariaLabel', { name: category.name })}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.title}>
          {t('manageCategoryChannelsDialog.title', { name: category.name })}
        </div>
        {channels.length === 0 ? (
          <p className={styles.emptyChannels}>{t('manageCategoryChannelsDialog.emptyChannels')}</p>
        ) : (
          <ul className={styles.channelList} role="list">
            {channels.map((channel) => (
              <li key={channel.id} className={styles.channelRow}>
                <label className={styles.channelLabel}>
                  <input
                    type="checkbox"
                    className={styles.checkbox}
                    aria-label={channel.name}
                    checked={checkedIds.has(channel.id)}
                    onChange={() => toggle(channel.id)}
                  />
                  <ChannelAvatar
                    name={channel.name}
                    avatarUrl={channel.avatarUrl}
                    className={styles.channelAvatar}
                  />
                  <span className={styles.channelName}>{channel.name}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
        <div className={styles.actions}>
          <button type="button" className={styles.cancelButton} onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            className={styles.saveButton}
            disabled={isPending}
            onClick={handleSave}
          >
            {t('manageCategoryChannelsDialog.saveButton')}
          </button>
        </div>
      </div>
    </div>
  )
}
