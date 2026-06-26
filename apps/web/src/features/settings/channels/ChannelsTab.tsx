import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Channel } from '@shared/schemas/channel.schema'
import type { ChannelFilter } from '@shared/schemas/channel-filter.schema'
import { useChannelsPaginated } from '@/api/channels'
import { useSearchStore } from '@/stores/search-store'
import { useSetSearchPlaceholder } from '@/hooks/use-search-placeholder'
import { useDebounce } from '@/hooks/use-debounce'
import { useChannelActionsMenu } from '@/hooks/use-channel-actions-menu'
import { AddChannelDialog } from '@/features/channel/dialogs/AddChannelDialog.tsx'
import { Button } from '@/components/ui/button/Button'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { ChannelNameLink } from '@/components/ui/channel-name-link/ChannelNameLink'
import { useChannelNavigate } from '@/hooks/use-channel-navigate'
import { ContextMenu } from '@/components/ui/context-menu/ContextMenu'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { useInfiniteScroll } from '@/hooks/use-infinite-scroll'
import { EditChannelDialog } from '@/features/channel/dialogs/EditChannelDialog'
import { DeleteChannelDialog } from '@/features/channel/dialogs/DeleteChannelDialog'
import { ChannelFiltersDialog } from '@/features/channel/dialogs/ChannelFiltersDialog'
import { ChannelAvatarLink } from '@/components/ui/channel-avatar-link/ChannelAvatarLink'
import styles from './ChannelsTab.module.css'

function ChannelFiltersPreview({ filters = [] }: { filters?: ChannelFilter[] }) {
  const { t } = useTranslation()
  if (filters.length === 0) return <span className={styles.filterPreview} />

  const visibleFilters = filters.slice(0, 2)
  const hasMore = filters.length > visibleFilters.length
  const fieldLabel = (field: ChannelFilter['field']) =>
    field === 'TITLE'
      ? t('channelFiltersDialog.fieldTitle')
      : t('channelFiltersDialog.fieldDescription')
  const actionLabel = (mode: ChannelFilter['mode']) =>
    mode === 'BLACKLIST'
      ? t('channelsTab.filterPreviewBlacklistAction')
      : t('channelsTab.filterPreviewWhitelistAction')

  return (
    <span className={styles.filterPreview}>
      {visibleFilters.map((filter) => (
        <span key={filter.id} className={styles.filterChip}>
          <span>{fieldLabel(filter.field)}</span>
          <span>{actionLabel(filter.mode)}</span>
          <strong className={styles.filterExpression}>{filter.expressions[0] ?? ''}</strong>
        </span>
      ))}
      {hasMore && <span className={styles.filterOverflow}>...</span>}
    </span>
  )
}

export function ChannelsTab() {
  const { t } = useTranslation()
  const searchQuery = useSearchStore((s) => s.searchQuery)
  const resetSearch = useSearchStore((s) => s.reset)
  useSetSearchPlaceholder(t('channelsTab.searchPlaceholder'))

  const debouncedSearch = useDebounce(searchQuery, 300)

  useEffect(() => {
    return () => resetSearch()
  }, [resetSearch])

  const {
    channels,
    isLoading,
    fetchNextPage,
    hasNextPage = false,
    isFetchingNextPage = false,
    total,
  } = useChannelsPaginated(undefined, debouncedSearch)
  const sentinelRef = useInfiniteScroll(fetchNextPage, hasNextPage, isFetchingNextPage)
  const navigateToChannel = useChannelNavigate()
  const [addingChannel, setAddingChannel] = useState(false)
  const [editingChannel, setEditingChannel] = useState<Channel | null>(null)
  const [deletingChannel, setDeletingChannel] = useState<Channel | null>(null)
  const [filtersChannelId, setFiltersChannelId] = useState<number | null>(null)
  const actionsMenu = useContextMenuState<Channel>()
  const actionsChannel = actionsMenu.data
  const filtersChannel =
    filtersChannelId !== null ? (channels.find((c) => c.id === filtersChannelId) ?? null) : null

  const actionMenuItems = useChannelActionsMenu({
    channel: actionsChannel ?? null,
    t,
    keys: {
      filtersButton: 'channelsTab.filtersButton',
      muteButton: 'channelsTab.muteButton',
      unmuteButton: 'channelsTab.unmuteButton',
      refreshMetadataButton: 'channelsTab.refreshMetadataButton',
      refreshMetadataLoading: 'channelsTab.refreshMetadataLoading',
      refreshMetadataSuccess: 'channelsTab.refreshMetadataSuccess',
      refreshMetadataError: 'channelsTab.refreshMetadataError',
      editButton: 'channelsTab.editButton',
      deleteButton: 'channelsTab.deleteButton',
    },
    onFilters: () => actionsChannel && setFiltersChannelId(actionsChannel.id),
    onEdit: setEditingChannel,
    onDelete: setDeletingChannel,
  })

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.count}>
          {total !== undefined && t('channelsTab.count', { count: total })}
        </span>
        <Button icon="add-circle" onClick={() => setAddingChannel(true)}>
          {t('channelsTab.addButton')}
        </Button>
      </div>

      {isLoading ? (
        <p className={styles.loading}>{t('common.loading')}</p>
      ) : channels.length === 0 ? (
        <p className={styles.emptyState}>{t('channelsTab.emptyState')}</p>
      ) : (
        <>
          <ul className={styles.list} role="list">
            {channels.map((channel) => (
              <li
                key={channel.id}
                className={`${styles.row}${channel.muted ? ` ${styles.muted}` : ''}`}
              >
                <ChannelAvatarLink
                  name={channel.name}
                  avatarUrl={channel.avatarUrl}
                  channelYoutubeId={channel.youtubeChannelId}
                  channelYoutubeUrl={null}
                  onNavigate={navigateToChannel}
                  className={styles.avatarButton}
                  avatarClassName={styles.avatar}
                />
                <ChannelNameLink
                  channelName={channel.name}
                  channelYoutubeId={channel.youtubeChannelId}
                  channelYoutubeUrl={null}
                  onNavigate={navigateToChannel}
                  className={styles.name}
                />
                <ChannelFiltersPreview filters={channel.filterPreviews} />
                <span className={styles.actions}>
                  <IconButton
                    icon="more-vert"
                    label={t('common.moreOptions')}
                    aria-haspopup="menu"
                    aria-expanded={actionsChannel?.id === channel.id}
                    onClick={(e) => actionsMenu.open(e.currentTarget, channel)}
                  />
                </span>
              </li>
            ))}
          </ul>
          <div ref={sentinelRef} className={styles.sentinel} aria-hidden="true" />
          {isFetchingNextPage && (
            <p className={styles.loading} aria-live="polite">
              {t('common.loading')}
            </p>
          )}
        </>
      )}

      {addingChannel && <AddChannelDialog onClose={() => setAddingChannel(false)} />}
      {filtersChannel && (
        <ChannelFiltersDialog channel={filtersChannel} onClose={() => setFiltersChannelId(null)} />
      )}
      {editingChannel && (
        <EditChannelDialog channel={editingChannel} onClose={() => setEditingChannel(null)} />
      )}
      {deletingChannel && (
        <DeleteChannelDialog channel={deletingChannel} onClose={() => setDeletingChannel(null)} />
      )}
      {actionsMenu.anchor && actionsChannel && (
        <ContextMenu
          anchor={actionsMenu.anchor}
          items={actionMenuItems}
          onClose={actionsMenu.close}
          label={t('channelsTab.actionsMenuLabel', { name: actionsChannel.name })}
          placement="bottom-end"
        />
      )}
    </div>
  )
}
