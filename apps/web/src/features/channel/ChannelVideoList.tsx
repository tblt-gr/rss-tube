import { useCallback, useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { Video, VideoListQuery } from '@shared/schemas/video.schema'
import { useInfiniteFeedVideos } from '@/api/feed'
import { useSettings } from '@/api/settings'
import { usePlayerStore } from '@/stores/player-store'
import { useToastStore } from '@/stores/toast-store'
import { useSearchStore } from '@/stores/search-store'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { FeedSkeleton } from '@/components/skeleton/feed/FeedSkeleton'
import { FeedGrid } from '@/features/feed/feed-grid/FeedGrid'
import { useVideoActions } from '@/hooks/use-video-actions'
import { useInfiniteScroll } from '@/hooks/use-infinite-scroll'
import { DEFAULT_PAGE_LIMIT } from '@shared/constants'
import { getPreferredFeedColumns } from '@/lib/feed-columns-cache'
import styles from './ChannelPage.module.css'

interface ChannelVideoListProps {
  channelId: number
  sort: VideoListQuery['sort']
  order: VideoListQuery['order']
}

export function ChannelVideoList({ channelId, sort, order }: ChannelVideoListProps) {
  const { t } = useTranslation()
  const searchQuery = useSearchStore((s) => s.searchQuery)
  const menu = useContextMenuState<Video>()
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

  const {
    data,
    isLoading,
    error,
    fetchNextPage,
    hasNextPage = false,
    isFetchingNextPage = false,
  } = useInfiniteFeedVideos({
    page: 1,
    limit: DEFAULT_PAGE_LIMIT,
    channelId,
    includeHidden: true,
    includeMuted: true,
    q: searchQuery || undefined,
    sort,
    order,
  })
  const sentinelRef = useInfiniteScroll(fetchNextPage, hasNextPage, isFetchingNextPage)

  useEffect(() => {
    if (!error) return
    push(t('channelPage.loadError'), 'error')
  }, [error, push, t])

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

  return (
    <>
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

      {playlistSelectorDialog}
    </>
  )
}
