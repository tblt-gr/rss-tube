import { useCallback, useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { useHideVideo, useInfiniteFeedVideos } from '@/api/feed'
import { useCategories } from '@/api/categories'
import { useSettings } from '@/api/settings'
import { usePlayerStore } from '@/stores/player-store'
import { useToastStore } from '@/stores/toast-store'
import { useSearchStore } from '@/stores/search-store'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { FeedSkeleton } from '@/components/skeleton/feed/FeedSkeleton'
import { Skeleton } from '@/components/skeleton/Skeleton'
import { EmptyState } from './empty-state/EmptyState'
import { FeedGrid } from './feed-grid/FeedGrid'
import { useDebounce } from '@/hooks/use-debounce'
import { useInfiniteScroll } from '@/hooks/use-infinite-scroll'
import { useSetSearchPlaceholder } from '@/hooks/use-search-placeholder'
import { useVideoActions } from '@/hooks/use-video-actions'
import { DEFAULT_PAGE_LIMIT } from '@shared/constants'
import { getPreferredFeedColumns } from '@/lib/feed-columns-cache'
import styles from './Feed.module.css'

const HIDE_TOAST_DURATION = 8000

interface FeedProps {
  sidebarOpen?: boolean
  activeCategoryId: number | null
  onCategoryChange: (id: number | null) => void
}

export function Feed({ sidebarOpen = true, activeCategoryId, onCategoryChange }: FeedProps) {
  const { t } = useTranslation()
  const searchQuery = useSearchStore((s) => s.searchQuery)
  const resetSearch = useSearchStore((s) => s.reset)
  const debouncedSearch = useDebounce(searchQuery, 300)
  const menu = useContextMenuState<Video>()
  const queueNext = usePlayerStore((s) => s.queueNext)
  const push = useToastStore((s) => s.push)
  const { mutate: hideVideo } = useHideVideo()
  const { data: settings } = useSettings()
  const { data: categories = [] } = useCategories()
  const {
    handleAddToQueue,
    handleWatchLater,
    createStandardVideoMenuItems,
    playlistSelectorDialog,
  } = useVideoActions()
  const columnCount = getPreferredFeedColumns(settings?.feedColumns)

  const sortedCategories = [...categories].sort((a, b) => a.position - b.position)
  const activeCategory =
    activeCategoryId == null
      ? null
      : categories.find((category) => category.id === activeCategoryId)
  const searchPlaceholder = activeCategory
    ? t('subscriptions.categorySearchPlaceholder', { name: activeCategory.name })
    : t('subscriptions.searchPlaceholder')
  useSetSearchPlaceholder(searchPlaceholder)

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
    categoryId: activeCategoryId ?? undefined,
    q: debouncedSearch || undefined,
    hideWatched: settings?.hideWatchedGlobal || undefined,
  })
  const sentinelRef = useInfiniteScroll(fetchNextPage, hasNextPage, isFetchingNextPage)

  useEffect(() => {
    if (!error) return
    push(t('feed.loadError'), 'error')
  }, [error, push, t])

  const handlePlay = useCallback((video: Video) => queueNext(video), [queueNext])

  const handleHide = useCallback(
    (video: Video) =>
      hideVideo(
        { id: video.id, isHidden: true },
        {
          onSuccess: () =>
            push(
              t('toast.videoHidden', { title: video.title }),
              'success',
              video.thumbnailUrl ?? undefined,
              {
                label: t('toast.undo'),
                onClick: () => hideVideo({ id: video.id, isHidden: false }),
              },
              HIDE_TOAST_DURATION,
            ),
        },
      ),
    [hideVideo, push, t],
  )

  const handleContextMenu = useCallback(
    (video: Video, anchor: HTMLElement) => {
      menu.open(anchor, video)
    },
    [menu],
  )

  const menuItems = useMemo<ContextMenuEntry[]>(() => {
    const video = menu.data

    if (!video) return []

    return createStandardVideoMenuItems(video, { onHide: handleHide })
  }, [menu.data, createStandardVideoMenuItems, handleHide])

  const activeMenuVideoId = menu.data?.id ?? null

  const handleCategoryChange = useCallback(
    (id: number | null) => {
      onCategoryChange(id)
      resetSearch()
    },
    [onCategoryChange, resetSearch],
  )

  const showCategorySkeleton = isLoading || error
  const showCategoryBar = !showCategorySkeleton && sortedCategories.length > 0

  return (
    <div className={sidebarOpen ? styles.containerWithMenu : styles.container}>
      {showCategorySkeleton && (
        <div className={styles.chipBar} aria-hidden="true">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} data-testid="feed-category-skeleton">
              <Skeleton
                width={index === 0 ? 44 : 96}
                height={32}
                borderRadius="var(--border-radius-md)"
              />
            </div>
          ))}
        </div>
      )}
      {showCategoryBar && (
        <div className={styles.chipBar} role="toolbar" aria-label={t('categoriesTab.title')}>
          <button
            type="button"
            className={`${styles.chip}${activeCategoryId === null ? ` ${styles.chipActive}` : ''}`}
            aria-pressed={activeCategoryId === null}
            onClick={() => handleCategoryChange(null)}
          >
            {t('feed.chipAll')}
          </button>
          {sortedCategories.map((category) => (
            <button
              key={category.id}
              type="button"
              className={[
                styles.chip,
                activeCategoryId === category.id ? styles.chipActive : '',
                category.muted ? styles.chipMuted : '',
              ]
                .filter(Boolean)
                .join(' ')}
              aria-pressed={activeCategoryId === category.id}
              onClick={() => handleCategoryChange(category.id)}
            >
              {category.name} ({category.videoCount})
            </button>
          ))}
        </div>
      )}
      {(isLoading || error) && <FeedSkeleton columnCount={columnCount} />}
      {!isLoading && !error && data?.videos.length === 0 && debouncedSearch && (
        <p aria-live="polite">{t('search.noResults')}</p>
      )}
      {!isLoading && !error && data?.videos.length === 0 && !debouncedSearch && <EmptyState />}
      {!error && data && data.videos.length > 0 && (
        <>
          <FeedGrid
            videos={data.videos}
            activeVideoId={activeMenuVideoId}
            columnCount={columnCount}
            onPlay={handlePlay}
            onHide={handleHide}
            onWatchLater={handleWatchLater}
            onAddToQueue={handleAddToQueue}
            onContextMenu={handleContextMenu}
            highlightQuery={debouncedSearch || undefined}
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
    </div>
  )
}
