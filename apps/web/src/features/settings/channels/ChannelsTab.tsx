import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Channel } from '@shared/schemas/channel.schema'
import type { ChannelFilter } from '@shared/schemas/channel-filter.schema'
import { useChannelsPaginated, useRefreshChannelMetadata, useUpdateChannel } from '@/api/channels'
import { useSearchStore } from '@/stores/search-store'
import { useSetSearchPlaceholder } from '@/hooks/use-search-placeholder'
import { useToastStore } from '@/stores/toast-store'
import { AddChannelDialog } from '@/features/feed/add-channel-dialog/AddChannelDialog'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { ChannelNameLink } from '@/components/ui/channel-name-link/ChannelNameLink'
import { useChannelNavigate } from '@/hooks/use-channel-navigate'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { Icon } from '@/components/ui/icon/Icon'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { useInfiniteScroll } from '@/hooks/use-infinite-scroll'
import { EditChannelDialog } from './dialogs/EditChannelDialog'
import { DeleteChannelDialog } from './dialogs/DeleteChannelDialog'
import { ChannelFiltersDialog } from './dialogs/ChannelFiltersDialog'
import { ChannelAvatar } from '@/components/ui/channel-avatar/ChannelAvatar'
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
  const push = useToastStore((s) => s.push)
  const searchQuery = useSearchStore((s) => s.searchQuery)
  const resetSearch = useSearchStore((s) => s.reset)
  useSetSearchPlaceholder(t('channelsTab.searchPlaceholder'))

  const [debouncedSearch, setDebouncedSearch] = useState(searchQuery)

  useEffect(() => {
    const id = setTimeout(() => setDebouncedSearch(searchQuery), 300)
    return () => clearTimeout(id)
  }, [searchQuery])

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
  const { mutate: updateChannel } = useUpdateChannel()
  const { mutate: refreshChannelMetadata, isPending: isRefreshingMetadata } =
    useRefreshChannelMetadata()
  const navigateToChannel = useChannelNavigate()
  const [addingChannel, setAddingChannel] = useState(false)
  const [editingChannel, setEditingChannel] = useState<Channel | null>(null)
  const [deletingChannel, setDeletingChannel] = useState<Channel | null>(null)
  const [filtersChannelId, setFiltersChannelId] = useState<number | null>(null)
  const actionsMenu = useContextMenuState<Channel>()
  const actionsChannel = actionsMenu.data
  const filtersChannel =
    filtersChannelId !== null ? (channels.find((c) => c.id === filtersChannelId) ?? null) : null

  const handleToggleMute = useCallback(
    (channel: Channel) => {
      const nextMuted = !channel.muted
      updateChannel(
        { id: channel.id, muted: nextMuted },
        {
          onSuccess: (data) => {
            push(
              nextMuted
                ? t('toast.channelMuted', { name: data.name })
                : t('toast.channelUnmuted', { name: data.name }),
            )
          },
        },
      )
    },
    [push, t, updateChannel],
  )

  const actionMenuItems = useMemo<ContextMenuEntry[]>(() => {
    if (!actionsChannel) return []

    return [
      {
        icon: <Icon name="tune" aria-hidden />,
        label: t('channelsTab.filtersButton'),
        onClick: () => setFiltersChannelId(actionsChannel.id),
      },
      {
        icon: (
          <Icon name={actionsChannel.muted ? 'notifications-off' : 'notifications'} aria-hidden />
        ),
        label: actionsChannel.muted ? t('channelsTab.unmuteButton') : t('channelsTab.muteButton'),
        onClick: () => handleToggleMute(actionsChannel),
      },
      {
        icon: <Icon name="refresh" spinning={isRefreshingMetadata} aria-hidden />,
        label: isRefreshingMetadata
          ? t('channelsTab.refreshMetadataLoading')
          : t('channelsTab.refreshMetadataButton'),
        onClick: () =>
          refreshChannelMetadata(actionsChannel.id, {
            onSuccess: () => push(t('channelsTab.refreshMetadataSuccess')),
            onError: () => push(t('channelsTab.refreshMetadataError'), 'error'),
          }),
        disabled: isRefreshingMetadata,
      },
      {
        icon: <Icon name="edit" aria-hidden />,
        label: t('channelsTab.editButton'),
        onClick: () => setEditingChannel(actionsChannel),
      },
      { separator: true as const },
      {
        icon: <Icon name="delete" aria-hidden />,
        label: t('channelsTab.deleteButton'),
        tone: 'danger',
        onClick: () => setDeletingChannel(actionsChannel),
      },
    ]
  }, [actionsChannel, handleToggleMute, isRefreshingMetadata, push, refreshChannelMetadata, t])

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.count}>
          {total !== undefined && t('channelsTab.count', { count: total })}
        </span>
        <button
          type="button"
          className={styles.createButton}
          onClick={() => setAddingChannel(true)}
        >
          <Icon name="add-circle" aria-hidden />
          {t('channelsTab.addButton')}
        </button>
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
                <ChannelAvatar
                  name={channel.name}
                  avatarUrl={channel.avatarUrl}
                  className={styles.avatar}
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
