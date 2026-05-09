import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { useFeedVideos, useHideVideo } from '@/api/feed'
import { useCategories } from '@/api/categories'
import { usePlaylists, useAddVideoToPlaylist } from '@/api/playlists'
import { useSettings } from '@/api/settings'
import { usePlayerStore } from '@/stores/player-store'
import { useToastStore } from '@/stores/toast-store'
import { useSearchStore } from '@/stores/search-store'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { Icon } from '@/components/ui/icon/Icon'
import { PlaylistSelectorDialog } from '@/features/playlists/dialogs/PlaylistSelectorDialog'
import { FeedSkeleton } from '@/components/skeleton/feed/FeedSkeleton'
import { EmptyState } from './empty-state/EmptyState'
import { FeedGrid } from './feed-grid/FeedGrid'
import { Pagination } from './pagination/Pagination'
import { ApiError } from '@/lib/api'
import { useDebounce } from '@/hooks/use-debounce'
import { useSetSearchPlaceholder } from '@/hooks/use-search-placeholder'
import styles from './Feed.module.css'

const DEFAULT_LIMIT = 30 as const

interface MenuState {
  video: Video
  anchor: HTMLElement
}

interface FeedProps {
  sidebarOpen?: boolean
  activeCategoryId: number | null
  onCategoryChange: (id: number | null) => void
}

export function Feed({ sidebarOpen = true, activeCategoryId, onCategoryChange }: FeedProps) {
  const { t } = useTranslation()
  const [page, setPage] = useState(1)
  const searchQuery = useSearchStore((s) => s.searchQuery)
  const resetSearch = useSearchStore((s) => s.reset)
  const debouncedSearch = useDebounce(searchQuery, 300)
  const [menu, setMenu] = useState<MenuState | null>(null)
  const [saveToPlaylistVideo, setSaveToPlaylistVideo] = useState<Video | null>(null)
  const play = usePlayerStore((s) => s.play)
  const addToQueue = usePlayerStore((s) => s.addToQueue)
  const push = useToastStore((s) => s.push)
  const { mutate: hideVideo } = useHideVideo()
  const { data: playlists = [] } = usePlaylists()
  const { mutate: addVideoToPlaylist } = useAddVideoToPlaylist()
  const { data: settings } = useSettings()
  const { data: categories = [] } = useCategories()
  const limit = settings?.videosPerPage ?? DEFAULT_LIMIT

  const sortedCategories = [...categories].sort((a, b) => a.position - b.position)
  const activeCategory =
    activeCategoryId == null ? null : categories.find((category) => category.id === activeCategoryId)
  const searchPlaceholder = activeCategory
    ? t('subscriptions.categorySearchPlaceholder', { name: activeCategory.name })
    : t('subscriptions.searchPlaceholder')
  useSetSearchPlaceholder(searchPlaceholder)

  const { data, isLoading, error } = useFeedVideos({
    page,
    limit,
    categoryId: activeCategoryId ?? undefined,
    q: debouncedSearch || undefined,
  })

  useEffect(() => {
    if (!error) return
    push(t('feed.loadError'), 'error')
  }, [error, push, t])

  useEffect(() => {
    setPage(1)
  }, [activeCategoryId])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch])

  const handlePlay = useCallback(
    (video: Video) => play(video),
    [play],
  )

  const handleHide = useCallback(
    (video: Video) =>
      hideVideo({ id: video.id, isHidden: true }, { onSuccess: () => push(t('toast.videoHidden')) }),
    [hideVideo, push, t],
  )

  const handleWatchLater = useCallback(
    (video: Video) => {
      const watchLater = playlists.find((p) => p.type === 'WATCH_LATER')
      if (!watchLater) {
        push(t('common.error'), 'error')
        return
      }
      addVideoToPlaylist(
        { playlistSlug: watchLater.slug, videoId: video.id },
        {
          onSuccess: () =>
            push(t('toast.addedToWatchLater'), 'success', video.thumbnailUrl ?? undefined),
          onError: (error: Error) => {
            if (error instanceof ApiError && error.status === 409) {
              push(t('toast.alreadyInWatchLater'), 'success', video.thumbnailUrl ?? undefined)
            } else {
              push(t('common.error'), 'error')
            }
          },
        },
      )
    },
    [playlists, addVideoToPlaylist, push, t],
  )

  const handleAddToQueue = useCallback(
    (video: Video) => {
      addToQueue(video)
      push(t('toast.addedToQueue'))
    },
    [addToQueue, push, t],
  )

  const handleSaveToPlaylist = useCallback((video: Video) => {
    setSaveToPlaylistVideo(video)
  }, [])

  const handleContextMenu = useCallback((video: Video, anchor: HTMLElement) => {
    setMenu({ video, anchor })
  }, [])

  const menuItems = useMemo<ContextMenuEntry[]>(
    () =>
      menu
        ? [
            {
              icon: <Icon name="queue-add" aria-hidden />,
              label: t('feed.contextMenu.addToQueue'),
              onClick: () => {
                addToQueue(menu.video)
                push(t('toast.addedToQueue'))
              },
            },
            {
              icon: <Icon name="watch-later" aria-hidden />,
              label: t('feed.contextMenu.watchLater'),
              onClick: () => handleWatchLater(menu.video),
            },
            {
              icon: <Icon name="save-to-playlist" aria-hidden />,
              label: t('feed.contextMenu.saveToPlaylist'),
              onClick: () => handleSaveToPlaylist(menu.video),
            },
            { separator: true as const },
            {
              icon: <Icon name="hide" aria-hidden />,
              label: t('feed.contextMenu.hideVideo'),
              onClick: () => handleHide(menu.video),
            },
          ]
        : [],
    [menu, addToQueue, handleWatchLater, handleSaveToPlaylist, handleHide, t],
  )

  const handleCategoryChange = useCallback(
    (id: number | null) => {
      onCategoryChange(id)
      resetSearch()
      setPage(1)
    },
    [onCategoryChange, resetSearch],
  )

  return (
    <div className={sidebarOpen ? styles.containerWithMenu : styles.container}>
      {sortedCategories.length > 0 && (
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
      {(isLoading || error) && <FeedSkeleton />}
      {!isLoading && !error && data?.videos.length === 0 && debouncedSearch && (
        <p aria-live="polite">{t('search.noResults')}</p>
      )}
      {!isLoading && !error && data?.videos.length === 0 && !debouncedSearch && <EmptyState />}
      {!error && data && data.videos.length > 0 && (
        <>
          <FeedGrid
            videos={data.videos}
            activeVideoId={menu?.video.id ?? null}
            onPlay={handlePlay}
            onHide={handleHide}
            onWatchLater={handleWatchLater}
            onAddToQueue={handleAddToQueue}
            onContextMenu={handleContextMenu}
            highlightQuery={debouncedSearch || undefined}
          />
          <Pagination page={data.page} totalPages={data.totalPages} onPageChange={setPage} />
        </>
      )}

      {menu && (
        <ContextMenu
          anchor={menu.anchor}
          items={menuItems}
          onClose={() => setMenu(null)}
        />
      )}

      {saveToPlaylistVideo && (
        <PlaylistSelectorDialog
          videoId={saveToPlaylistVideo.id}
          videoTitle={saveToPlaylistVideo.title}
          videoThumbnailUrl={saveToPlaylistVideo.thumbnailUrl ?? undefined}
          onClose={() => setSaveToPlaylistVideo(null)}
        />
      )}
    </div>
  )
}
