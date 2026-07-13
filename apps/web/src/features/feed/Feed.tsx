import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import type { Video } from '@shared/schemas/video.schema'
import { generateSlug } from '@shared/slug'
import { useHideVideo, useInfiniteFeedVideos } from '@/api/feed'
import { useCategories } from '@/api/categories'
import { useSettings } from '@/api/settings'
import { usePlayerStore } from '@/stores/player-store'
import { HIDE_TOAST_DURATION, useToastStore } from '@/stores/toast-store'
import { useSearchStore } from '@/stores/search-store'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { FeedSkeleton } from '@/components/skeleton/feed/FeedSkeleton'
import { Skeleton } from '@/components/skeleton/Skeleton'
import { EmptyState } from '@/features/feed/empty-state/EmptyState'
import { FeedGrid } from '@/features/feed/feed-grid/FeedGrid'
import { useInfiniteScroll } from '@/hooks/use-infinite-scroll'
import { useSetSearchPlaceholder } from '@/hooks/use-search-placeholder'
import { useVideoActions } from '@/hooks/use-video-actions'
import { DEFAULT_PAGE_LIMIT } from '@shared/constants'
import { getPreferredFeedColumns } from '@/lib/feed-columns-cache'
import { Chip } from '@/components/ui/chip/Chip'
import { PageContainer } from '@/components/layout/page-container/PageContainer'
import styles from './Feed.module.css'

interface FeedProps {
  sidebarOpen?: boolean
  activeCategoryId: number | null
}

export function Feed({ sidebarOpen = true, activeCategoryId }: FeedProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const searchQuery = useSearchStore((s) => s.searchQuery)
  const resetSearch = useSearchStore((s) => s.reset)
  const menu = useContextMenuState<Video>()
  const [showHidden, setShowHidden] = useState(false)
  const queueNext = usePlayerStore((s) => s.queueNext)
  const push = useToastStore((s) => s.push)
  const { mutate: hideVideo } = useHideVideo()
  const { data: settings } = useSettings()
  const { data: categories = [] } = useCategories({
    q: searchQuery || undefined,
    hideWatched: settings?.hideWatchedGlobal || undefined,
  })
  const {
    handleAddToQueue,
    handleWatchLater,
    createStandardVideoMenuItems,
    playlistSelectorDialog,
  } = useVideoActions()
  const columnCount = getPreferredFeedColumns(settings?.feedColumns)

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
    q: searchQuery || undefined,
    hideWatched: settings?.hideWatchedGlobal || undefined,
    includeHidden: showHidden || undefined,
  })
  const sentinelRef = useInfiniteScroll(fetchNextPage, hasNextPage, isFetchingNextPage)

  useEffect(() => {
    if (!error) return
    push(t('feed.loadError'), 'error')
  }, [error, push, t])

  const handlePlay = useCallback((video: Video) => queueNext(video), [queueNext])

  const handleHide = useCallback(
    (video: Video) => {
      if (video.isHidden) {
        hideVideo({ id: video.id, isHidden: false })
        return
      }

      hideVideo(
        { id: video.id, isHidden: true },
        {
          onSuccess: () =>
            push(
              t('toast.videoHidden'),
              'success',
              video.thumbnailUrl ?? undefined,
              video.title,
              {
                label: t('toast.undo'),
                onClick: () => hideVideo({ id: video.id, isHidden: false }),
              },
              HIDE_TOAST_DURATION,
            ),
        },
      )
    },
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
      resetSearch()
      if (id === null) {
        navigate('/subscriptions')
      } else {
        const cat = categories.find((c) => c.id === id)
        if (cat) navigate(`/subscriptions/${generateSlug(cat.name)}`)
      }
    },
    [categories, navigate, resetSearch],
  )

  const showCategorySkeleton = isLoading || error
  const showCategoryBar = !showCategorySkeleton

  return (
    <PageContainer sidebarOpen={sidebarOpen} variant="fill" mobileFlushTop>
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
          <Chip active={activeCategoryId === null} onClick={() => handleCategoryChange(null)}>
            {t('feed.chipAll')}
          </Chip>
          {categories.map((category) => (
            <Chip
              key={category.id}
              active={activeCategoryId === category.id}
              muted={category.muted}
              onClick={() => handleCategoryChange(category.id)}
            >
              {category.name} ({category.videoCount})
            </Chip>
          ))}
          <Chip active={showHidden} onClick={() => setShowHidden((value) => !value)}>
            {t('feed.chipHidden')}
          </Chip>
        </div>
      )}
      {(isLoading || error) && <FeedSkeleton columnCount={columnCount} />}
      {!isLoading && !error && data?.videos.length === 0 && searchQuery && (
        <p aria-live="polite">{t('search.noResults')}</p>
      )}
      {!isLoading && !error && data?.videos.length === 0 && !searchQuery && <EmptyState />}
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
            highlightQuery={searchQuery || undefined}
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
    </PageContainer>
  )
}
