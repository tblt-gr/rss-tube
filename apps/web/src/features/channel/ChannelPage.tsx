import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import type { Channel } from '@shared/schemas/channel.schema'
import { useChannelByYoutubeId, useRefreshChannelMetadata, useUpdateChannel } from '@/api/channels'
import { useInfiniteFeedVideos } from '@/api/feed'
import { useSettings } from '@/api/settings'
import { usePlayerStore } from '@/stores/player-store'
import { useToastStore } from '@/stores/toast-store'
import { useSearchStore } from '@/stores/search-store'
import { useDebounce } from '@/hooks/use-debounce'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { Icon } from '@/components/ui/icon/Icon'
import { Skeleton } from '@/components/skeleton/Skeleton'
import { FeedSkeleton } from '@/components/skeleton/feed/FeedSkeleton'
import { FeedGrid } from '@/features/feed/feed-grid/FeedGrid'
import { Chip } from '@/components/ui/chip/Chip'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { EditChannelDialog } from '@/features/settings/channels/dialogs/EditChannelDialog'
import { DeleteChannelDialog } from '@/features/settings/channels/dialogs/DeleteChannelDialog'
import { ChannelFiltersDialog } from '@/features/settings/channels/dialogs/ChannelFiltersDialog'
import { useSetSearchPlaceholder } from '@/hooks/use-search-placeholder'
import { useVideoActions } from '@/hooks/use-video-actions'
import { useInfiniteScroll } from '@/hooks/use-infinite-scroll'
import { DEFAULT_PAGE_LIMIT } from '@shared/constants'
import { getPreferredFeedColumns } from '@/lib/feed-columns-cache'
import styles from './ChannelPage.module.css'

type SortOption = 'recent' | 'popular' | 'oldest'

const SORT_QUERY: Record<SortOption, { sort: 'publishedAt' | 'viewCount'; order: 'asc' | 'desc' }> =
  {
    recent: { sort: 'publishedAt', order: 'desc' },
    popular: { sort: 'viewCount', order: 'desc' },
    oldest: { sort: 'publishedAt', order: 'asc' },
  }

interface ChannelPageProps {
  sidebarOpen?: boolean
}

export function ChannelPage({ sidebarOpen = true }: ChannelPageProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const params = useParams<{ id: string }>()
  const youtubeChannelId = params.id ?? null

  const searchQuery = useSearchStore((s) => s.searchQuery)
  const debouncedSearch = useDebounce(searchQuery, 300)
  const menu = useContextMenuState<Video>()
  const [channelMenuAnchor, setChannelMenuAnchor] = useState<HTMLElement | null>(null)
  const [editingChannel, setEditingChannel] = useState<Channel | null>(null)
  const [deletingChannel, setDeletingChannel] = useState<Channel | null>(null)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [sortBy, setSortBy] = useState<SortOption>('recent')

  const queueNext = usePlayerStore((s) => s.queueNext)
  const push = useToastStore((s) => s.push)
  const {
    handleAddToQueue,
    handleWatchLater,
    createStandardVideoMenuItems,
    playlistSelectorDialog,
  } = useVideoActions()

  const { mutate: updateChannel } = useUpdateChannel()
  const { mutate: refreshChannelMetadata, isPending: isRefreshingMetadata } =
    useRefreshChannelMetadata()
  const { data: settings } = useSettings()
  const columnCount = getPreferredFeedColumns(settings?.feedColumns)

  const { data: channel, error: channelError } = useChannelByYoutubeId(youtubeChannelId)
  const showChannelHeaderSkeleton = channel === undefined && !channelError
  useSetSearchPlaceholder(
    channel?.name ? t('channelPage.searchPlaceholder', { name: channel.name }) : undefined,
  )
  const {
    data,
    isLoading,
    error,
    fetchNextPage,
    hasNextPage = false,
    isFetchingNextPage = false,
  } = useInfiniteFeedVideos(
    {
      page: 1,
      limit: DEFAULT_PAGE_LIMIT,
      channelId: channel?.id,
      includeHidden: true,
      includeMuted: true,
      q: debouncedSearch || undefined,
      sort: SORT_QUERY[sortBy].sort,
      order: SORT_QUERY[sortBy].order,
    },
    { enabled: channel !== undefined },
  )
  const sentinelRef = useInfiniteScroll(fetchNextPage, hasNextPage, isFetchingNextPage)

  useEffect(() => {
    if (!error) return
    push(t('channelPage.loadError'), 'error')
  }, [error, push, t])

  const handleToggleMute = useCallback(() => {
    if (!channel) return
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
  }, [channel, updateChannel, push, t])

  const handleRefreshMetadata = useCallback(() => {
    if (!channel) return
    refreshChannelMetadata(channel.id, {
      onSuccess: () => push(t('channelPage.refreshMetadataSuccess')),
      onError: () => push(t('channelPage.refreshMetadataError'), 'error'),
    })
  }, [channel, refreshChannelMetadata, push, t])

  const handleDeleteSuccess = useCallback(() => {
    navigate('/subscriptions', { replace: true })
  }, [navigate])

  const handlePlay = useCallback((video: Video) => queueNext(video), [queueNext])

  const handleContextMenu = useCallback(
    (video: Video, anchor: HTMLElement) => {
      menu.open(anchor, video)
    },
    [menu],
  )

  const menuItems = useMemo<ContextMenuEntry[]>(() => {
    const video = menu.data

    if (!video) return []

    return createStandardVideoMenuItems(video)
  }, [menu.data, createStandardVideoMenuItems])

  const activeMenuVideoId = menu.data?.id ?? null

  const channelMenuItems = useMemo<ContextMenuEntry[]>(
    () =>
      channel
        ? [
            {
              icon: <Icon name="tune" aria-hidden />,
              label: t('channelPage.filtersButton'),
              onClick: () => setFiltersOpen(true),
            },
            {
              icon: (
                <Icon name={channel.muted ? 'notifications-off' : 'notifications'} aria-hidden />
              ),
              label: channel.muted ? t('channelPage.unmuteButton') : t('channelPage.muteButton'),
              onClick: handleToggleMute,
            },
            {
              icon: <Icon name="refresh" spinning={isRefreshingMetadata} aria-hidden />,
              label: isRefreshingMetadata
                ? t('channelPage.refreshMetadataLoading')
                : t('channelPage.refreshMetadataButton'),
              onClick: handleRefreshMetadata,
              disabled: isRefreshingMetadata,
            },
            {
              icon: <Icon name="edit" aria-hidden />,
              label: t('channelPage.editButton'),
              onClick: () => setEditingChannel(channel),
            },
            { separator: true as const },
            {
              icon: <Icon name="delete" aria-hidden />,
              label: t('channelPage.deleteButton'),
              tone: 'danger',
              onClick: () => setDeletingChannel(channel),
            },
          ]
        : [],
    [channel, handleToggleMute, handleRefreshMetadata, isRefreshingMetadata, t],
  )

  if (!youtubeChannelId) return null

  const avatarUrl = channel?.avatarUrl?.startsWith('https://') ? channel.avatarUrl : null
  const bannerUrl = channel?.bannerUrl?.startsWith('https://') ? channel.bannerUrl : null

  return (
    <div className={sidebarOpen ? styles.containerWithMenu : styles.container}>
      {showChannelHeaderSkeleton && <div className={styles.bannerSkeleton} aria-hidden="true" />}
      {bannerUrl && (
        <img
          className={styles.banner}
          src={bannerUrl}
          alt={t('channelPage.bannerAlt', { name: channel?.name ?? '' })}
        />
      )}
      <div className={styles.header}>
        {showChannelHeaderSkeleton ? (
          <>
            <div data-testid="channel-header-skeleton-avatar">
              <Skeleton width={56} height={56} borderRadius="var(--border-radius-round)" />
            </div>
            <div className={styles.headerTextSkeleton}>
              <div
                className={styles.channelNameSkeleton}
                data-testid="channel-header-skeleton-title"
              >
                <Skeleton width={220} height={22} />
                <Skeleton width={32} height={32} borderRadius="var(--border-radius-round)" />
              </div>
              <div data-testid="channel-header-skeleton-count">
                <Skeleton width={90} height={14} />
              </div>
            </div>
            <div className={styles.headerActions}>
              <div className={styles.actionSkeleton} data-testid="channel-header-skeleton-action">
                <Skeleton width={40} height={40} borderRadius="var(--border-radius-round)" />
              </div>
              <div className={styles.actionSkeleton} data-testid="channel-header-skeleton-action">
                <Skeleton width={40} height={40} borderRadius="var(--border-radius-round)" />
              </div>
            </div>
          </>
        ) : (
          <>
            {avatarUrl ? (
              <img
                className={styles.avatar}
                src={avatarUrl}
                alt={t('channelPage.avatarAlt', { name: channel?.name ?? '' })}
              />
            ) : (
              <div className={styles.avatarInitial} aria-hidden="true">
                {channel?.name?.charAt(0).toUpperCase() ?? ''}
              </div>
            )}
            <div>
              <div className={styles.channelName}>
                {channel?.name ?? ''}
                <IconButton
                  className={styles.iconMute}
                  icon={channel?.muted ? 'notifications-off' : 'notifications'}
                  label={
                    channel?.muted ? t('channelPage.unmuteButton') : t('channelPage.muteButton')
                  }
                  title={
                    channel?.muted ? t('channelPage.unmuteButton') : t('channelPage.muteButton')
                  }
                  onClick={handleToggleMute}
                />
              </div>
              <div className={styles.videoCount}>
                {t('channelPage.videoCount', { count: data?.total ?? 0 })}
              </div>
            </div>
            {channel && (
              <div className={styles.headerActions}>
                <a
                  className={styles.iconLink}
                  href={`https://www.youtube.com/channel/${youtubeChannelId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t('channelPage.openOnYoutube')}
                  title={t('channelPage.openOnYoutube')}
                >
                  <Icon name="external-link" aria-hidden />
                </a>
                <IconButton
                  icon="more-vert"
                  label={t('channelPage.actions')}
                  aria-haspopup="true"
                  aria-expanded={channelMenuAnchor !== null}
                  onClick={(e) => setChannelMenuAnchor(e.currentTarget)}
                />
              </div>
            )}
          </>
        )}
      </div>

      {channel && (
        <div className={styles.chipBar} role="toolbar" aria-label={t('channelPage.sortLabel')}>
          <Chip active={sortBy === 'recent'} onClick={() => setSortBy('recent')}>
            {t('channelPage.sortRecent')}
          </Chip>
          <Chip active={sortBy === 'popular'} onClick={() => setSortBy('popular')}>
            {t('channelPage.sortPopular')}
          </Chip>
          <Chip active={sortBy === 'oldest'} onClick={() => setSortBy('oldest')}>
            {t('channelPage.sortOldest')}
          </Chip>
        </div>
      )}

      {isLoading && <FeedSkeleton columnCount={columnCount} />}

      {!isLoading && !error && data && data.videos.length === 0 && (
        <p className={styles.emptyState}>{t('channelPage.emptyState')}</p>
      )}

      {!error && data && data.videos.length > 0 && (
        <>
          <FeedGrid
            videos={data.videos}
            activeVideoId={activeMenuVideoId}
            columnCount={columnCount}
            onPlay={handlePlay}
            onWatchLater={handleWatchLater}
            onAddToQueue={handleAddToQueue}
            onContextMenu={handleContextMenu}
            highlightQuery={debouncedSearch || undefined}
            showChannelName={false}
          />
          <div ref={sentinelRef} className={styles.sentinel} aria-hidden="true" />
          {isFetchingNextPage && (
            <p className={styles.loadingMore} aria-live="polite">
              {t('common.loading')}
            </p>
          )}
        </>
      )}

      {menu.anchor && (
        <ContextMenu
          anchor={menu.anchor}
          items={menuItems}
          placement="bottom-end"
          onClose={menu.close}
        />
      )}

      {channelMenuAnchor && (
        <ContextMenu
          anchor={channelMenuAnchor}
          items={channelMenuItems}
          onClose={() => setChannelMenuAnchor(null)}
        />
      )}

      {playlistSelectorDialog}

      {editingChannel && (
        <EditChannelDialog channel={editingChannel} onClose={() => setEditingChannel(null)} />
      )}

      {deletingChannel && (
        <DeleteChannelDialog
          channel={deletingChannel}
          onClose={() => setDeletingChannel(null)}
          onSuccess={handleDeleteSuccess}
        />
      )}

      {filtersOpen && channel && (
        <ChannelFiltersDialog channel={channel} onClose={() => setFiltersOpen(false)} />
      )}
    </div>
  )
}
