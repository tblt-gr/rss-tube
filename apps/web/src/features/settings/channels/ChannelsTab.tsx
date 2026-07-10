import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useChannelsPaginated } from '@/api/channels'
import { useSearchStore } from '@/stores/search-store'
import { useSetSearchPlaceholder } from '@/hooks/use-search-placeholder'
import { AddChannelDialog } from '@/features/channel/dialogs/AddChannelDialog.tsx'
import { Button } from '@/components/ui/button/Button'
import { ChannelList } from '@/features/settings/channels/ChannelList'
import styles from './ChannelsTab.module.css'

export function ChannelsTab() {
  const { t } = useTranslation()
  const searchQuery = useSearchStore((s) => s.searchQuery)
  const resetSearch = useSearchStore((s) => s.reset)
  useSetSearchPlaceholder(t('channelsTab.searchPlaceholder'))

  useEffect(() => {
    return () => resetSearch()
  }, [resetSearch])

  const { total } = useChannelsPaginated(undefined, searchQuery)
  const [addingChannel, setAddingChannel] = useState(false)

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.count}>
          {total !== undefined && t('channelsTab.count', { count: total })}
        </span>
        <Button
          icon="add-circle"
          aria-label={t('channelsTab.addButton')}
          className={styles.addButton}
          onClick={() => setAddingChannel(true)}
        >
          <span className={styles.addButtonLabel}>{t('channelsTab.addButton')}</span>
        </Button>
      </div>

      <ChannelList />

      {addingChannel && <AddChannelDialog onClose={() => setAddingChannel(false)} />}
    </div>
  )
}
