import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import type { Channel } from '@shared/schemas/channel.schema'
import { useChannelByYoutubeId } from '@/api/channels'
import { useInfiniteFeedVideos } from '@/api/feed'
import { useSettings } from '@/api/settings'
import { usePlayerStore } from '@/stores/player-store'
import { useToastStore } from '@/stores/toast-store'
import { useSearchStore } from '@/stores/search-store'
import { useChannelActionsMenu } from '@/hooks/use-channel-actions-menu'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { Icon } from '@/components/ui/icon/Icon'
import { Skeleton } from '@/components/skeleton/Skeleton'
import { FeedSkeleton } from '@/components/skeleton/feed/FeedSkeleton'
import { FeedGrid } from '@/features/feed/feed-grid/FeedGrid'
import { Chip } from '@/components/ui/chip/Chip'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { MuteToggleButton } from '@/features/channel/MuteToggleButton'
import { EditChannelDialog } from '@/features/channel/dialogs/EditChannelDialog'
import { DeleteChannelDialog } from '@/features/channel/dialogs/DeleteChannelDialog'
import { ChannelFiltersDialog } from '@/features/channel/dialogs/ChannelFiltersDialog'
import { useSetSearchPlaceholder } from '@/hooks/use-search-placeholder'
import { useVideoActions } from '@/hooks/use-video-actions'
import { useInfiniteScroll } from '@/hooks/use-infinite-scroll'
import { useMediaQuery } from '@/hooks/use-media-query'
import { BREAKPOINT_QUERY } from '@/lib/breakpoints'
import { DEFAULT_PAGE_LIMIT } from '@shared/constants'
import { getPreferredFeedColumns } from '@/lib/feed-columns-cache'
import { PageContainer } from '@/components/layout/page-container/PageContainer'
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
      q: searchQuery || undefined,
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

  const isMobile = useMediaQuery(BREAKPOINT_QUERY.sm)

  const channelExtraMenuItems = useMemo<ContextMenuEntry[]>(() => {
    if (!isMobile || !youtubeChannelId) return []
    return [
      {
        icon: <Icon name="external-link" aria-hidden />,
        label: t('channelPage.openOnYoutube'),
        onClick: () =>
          window.open(
            `https://www.youtube.com/channel/${youtubeChannelId}`,
            '_blank',
            'noopener,noreferrer',
          ),
      },
    ]
  }, [isMobile, youtubeChannelId, t])

  const channelMenuItems = useChannelActionsMenu({
    channel: channel ?? null,
    t,
    extraEntries: channelExtraMenuItems,
    keys: {
      filtersButton: 'channelPage.filtersButton',
      muteButton: 'channelPage.muteButton',
      unmuteButton: 'channelPage.unmuteButton',
      refreshMetadataButton: 'channelPage.refreshMetadataButton',
      refreshMetadataLoading: 'channelPage.refreshMetadataLoading',
      refreshMetadataSuccess: 'channelPage.refreshMetadataSuccess',
      refreshMetadataError: 'channelPage.refreshMetadataError',
      editButton: 'channelPage.editButton',
      deleteButton: 'channelPage.deleteButton',
    },
    onFilters: () => setFiltersOpen(true),
    onEdit: setEditingChannel,
    onDelete: setDeletingChannel,
  })

  if (!youtubeChannelId) return null

  const avatarUrl = channel?.avatarUrl?.startsWith('https://') ? channel.avatarUrl : null
  const bannerUrl = channel?.bannerUrl?.startsWith('https://') ? channel.bannerUrl : null

  return (
    <PageContainer sidebarOpen={sidebarOpen} mobileFlushTop>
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
            <div className={styles.avatarSkeleton} data-testid="channel-header-skeleton-avatar">
              <Skeleton width="100%" height="100%" borderRadius="var(--border-radius-round)" />
            </div>
            <div className={styles.headerTextSkeleton}>
              <div
                className={styles.channelNameSkeleton}
                data-testid="channel-header-skeleton-title"
              >
                <span className={styles.channelNameBarSkeleton}>
                  <Skeleton width="100%" height="100%" />
                </span>
                {!isMobile && (
                  <Skeleton
                    width="var(--item-size-md)"
                    height="var(--item-size-md)"
                    borderRadius="var(--border-radius-round)"
                  />
                )}
              </div>
              <div data-testid="channel-header-skeleton-count">
                <Skeleton width={90} height={14} />
              </div>
            </div>
            <div className={styles.headerActions}>
              {!isMobile && (
                <div className={styles.actionSkeleton} data-testid="channel-header-skeleton-action">
                  <Skeleton width="100%" height="100%" borderRadius="var(--border-radius-round)" />
                </div>
              )}
              <div className={styles.actionSkeleton} data-testid="channel-header-skeleton-action">
                <Skeleton width="100%" height="100%" borderRadius="var(--border-radius-round)" />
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
            <div className={styles.headerText}>
              <div className={styles.channelName}>
                <span className={styles.channelNameText}>{channel?.name ?? ''}</span>
                {channel && !isMobile && (
                  <MuteToggleButton channel={channel} className={styles.iconMute} />
                )}
              </div>
              <div className={styles.videoCount}>
                {t('channelPage.videoCount', { count: data?.total ?? 0 })}
              </div>
            </div>
            {channel && (
              <div className={styles.headerActions}>
                {!isMobile && (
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
                )}
                <IconButton
                  icon="more-vert"
                  label={t('channelPage.actions')}
                  aria-haspopup="true"
                  aria-expanded={channelMenuAnchor !== null}
                  onClick={(e) => {
                    const trigger = e.currentTarget
                    setChannelMenuAnchor((prev) => (prev === trigger ? null : trigger))
                  }}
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
            highlightQuery={searchQuery || undefined}
            showChannelName={false}
            dimHidden={false}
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
    </PageContainer>
  )
}
