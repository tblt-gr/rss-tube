import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Category } from '@shared/schemas/category.schema'
import { useChannels } from '@/api/channels'
import { useSetCategoryChannels } from '@/api/categories'
import { useToastStore } from '@/stores/toast-store'
import { ChannelAvatar } from '@/components/ui/channel-avatar/ChannelAvatar'
import { Checkbox } from '@/components/ui/checkbox/Checkbox'
import { Dialog } from '@/components/ui/dialog/Dialog'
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

  const [checkedIds, setCheckedIds] = useState<Set<number>>(new Set())
  const [searchQuery, setSearchQuery] = useState('')

  const filteredChannels = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase()
    if (!normalizedQuery) return channels
    return channels.filter((channel) => channel.name.toLowerCase().includes(normalizedQuery))
  }, [channels, searchQuery])

  useEffect(() => {
    setCheckedIds(
      new Set(channels.filter((c) => c.categoryIds.includes(category.id)).map((c) => c.id)),
    )
  }, [channels, category.id])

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
    <Dialog
      title={t('manageCategoryChannelsDialog.title', { name: category.name })}
      onClose={onClose}
      disableEscapeWhenPending={isPending}
      dialogClassName={styles.manageDialog}
      buttons={[
        { label: t('common.cancel'), onClick: onClose, variant: 'ghost' },
        {
          label: t('manageCategoryChannelsDialog.saveButton'),
          onClick: handleSave,
          variant: 'primary',
          disabled: isPending,
        },
      ]}
    >
      {channels.length > 0 && (
        <input
          type="search"
          className={styles.searchInput}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t('manageCategoryChannelsDialog.searchPlaceholder')}
          aria-label={t('manageCategoryChannelsDialog.searchAriaLabel')}
        />
      )}

      {channels.length === 0 ? (
        <p className={styles.emptyChannels}>{t('manageCategoryChannelsDialog.emptyChannels')}</p>
      ) : filteredChannels.length === 0 ? (
        <p className={styles.emptyChannels}>{t('manageCategoryChannelsDialog.noSearchResults')}</p>
      ) : (
        <ul className={styles.channelList} role="list">
          {filteredChannels.map((channel) => (
            <li key={channel.id} className={styles.channelRow}>
              <Checkbox
                aria-label={channel.name}
                checked={checkedIds.has(channel.id)}
                onChange={() => toggle(channel.id)}
                containerClassName={styles.channelLabel}
                labelClassName={styles.channelLabelContent}
                label={
                  <>
                    <ChannelAvatar
                      name={channel.name}
                      avatarUrl={channel.avatarUrl}
                      className={styles.channelAvatar}
                    />
                    <span className={styles.channelName}>{channel.name}</span>
                  </>
                }
              />
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  )
}
