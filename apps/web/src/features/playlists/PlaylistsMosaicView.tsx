import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlaylistsPaginated, usePrefetchPlaylist } from '@/api/playlists'
import { useSettings } from '@/api/settings'
import { getPreferredFeedColumns } from '@/lib/feed-columns-cache'
import { PlaylistMosaicCard } from '@/components/ui/playlist-mosaic-card/PlaylistMosaicCard'
import { useSearchStore } from '@/stores/search-store'
import { useDebounce } from '@/hooks/use-debounce'
import { useSetSearchPlaceholder } from '@/hooks/use-search-placeholder'
import { useInfiniteScroll } from '@/hooks/use-infinite-scroll'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { Icon } from '@/components/ui/icon/Icon'
import { EmptyState } from '@/components/ui/empty-state/EmptyState'
import { getPlaylistDisplayName } from '@/lib/playlist-display-name'
import { getResponsiveFeedColumnVars } from '@/lib/responsive-feed-columns'
import { compareTextInsensitive } from '@/lib/text-sort'
import { CreatePlaylistDialog } from './dialogs/CreatePlaylistDialog'
import { PlaylistsMosaicViewSkeleton } from '@/components/skeleton/playlist/PlaylistsMosaicViewSkeleton'
import styles from './PlaylistsMosaicView.module.css'

type SortOrder = 'default' | 'az' | 'recentlyAdded'

interface PlaylistsMosaicViewProps {
  sidebarOpen?: boolean
}

export function PlaylistsMosaicView({ sidebarOpen = true }: PlaylistsMosaicViewProps) {
  const { t } = useTranslation()
  const searchQuery = useSearchStore((s) => s.searchQuery)
  const debouncedSearch = useDebounce(searchQuery, 200)
  const [sortOrder, setSortOrder] = useState<SortOrder>('default')
  const systemTypes = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase()
    if (!query) return undefined
    const types: Array<'WATCH_LATER' | 'LIKES'> = []
    if (t('playlist.watchLaterName').toLowerCase().includes(query)) types.push('WATCH_LATER')
    if (t('playlist.likesName').toLowerCase().includes(query)) types.push('LIKES')
    return types.length > 0 ? types : undefined
  }, [debouncedSearch, t])
  const {
    playlists,
    isLoading,
    error,
    fetchNextPage,
    hasNextPage = false,
    isFetchingNextPage = false,
    total,
  } = usePlaylistsPaginated({
    q: debouncedSearch.trim() || undefined,
    sort: sortOrder,
    systemTypes,
  })
  const { data: settings } = useSettings()
  const columnCount = getPreferredFeedColumns(settings?.feedColumns)
  const sentinelRef = useInfiniteScroll(fetchNextPage, hasNextPage, isFetchingNextPage)
  const prefetchPlaylist = usePrefetchPlaylist()
  const [sortMenuAnchor, setSortMenuAnchor] = useState<HTMLElement | null>(null)
  const [showCreate, setShowCreate] = useState(false)

  useSetSearchPlaceholder(t('playlistsMosaicView.searchPlaceholder'))

  const sortMenuItems: ContextMenuEntry[] = useMemo(
    () =>
      (['default', 'az', 'recentlyAdded'] as const).map((option) => ({
        label: t(`playlistsMosaicView.sort.${option}`),
        role: 'menuitemradio' as const,
        checked: sortOrder === option,
        onClick: () => setSortOrder(option),
      })),
    [sortOrder, t],
  )
  const displayedPlaylists = useMemo(() => {
    if (sortOrder !== 'az') return playlists
    return [...playlists].sort((a, b) =>
      compareTextInsensitive(getPlaylistDisplayName(a, t), getPlaylistDisplayName(b, t)),
    )
  }, [playlists, sortOrder, t])

  return (
    <main className={sidebarOpen ? styles.container : styles.containerNoMenu}>
      <div className={styles.header}>
        <h1 className={styles.title}>
          {t('playlistsMosaicView.title')}
          {total !== undefined && <span className={styles.count}>({total})</span>}
        </h1>
        <button type="button" className={styles.createButton} onClick={() => setShowCreate(true)}>
          <Icon name="add-circle" aria-hidden />
          {t('playlistsMosaicView.addPlaylist')}
        </button>
      </div>
      <div className={styles.toolbar}>
        <button
          className={styles.sortButton}
          onClick={(e) => {
            const anchor = e.currentTarget
            setSortMenuAnchor((current) => (current === anchor ? null : anchor))
          }}
          aria-expanded={sortMenuAnchor !== null}
          aria-haspopup="menu"
          aria-label={t('playlistsMosaicView.sortAriaLabel')}
        >
          {t(`playlistsMosaicView.sort.${sortOrder}`)}
          <Icon name="chevron-down" aria-hidden />
        </button>
      </div>
      {(isLoading || error) && <PlaylistsMosaicViewSkeleton columnCount={columnCount} />}
      {!isLoading && !error && displayedPlaylists.length === 0 && (
        <EmptyState
          icon="playlist"
          title={
            debouncedSearch.trim() ? t('search.noResults') : t('playlistsMosaicView.emptyState')
          }
        />
      )}
      {displayedPlaylists.length > 0 && (
        <>
          <div
            className={styles.grid}
            style={getResponsiveFeedColumnVars(columnCount)}
          >
            {displayedPlaylists.map((playlist) => (
              <PlaylistMosaicCard
                key={playlist.slug}
                playlist={playlist}
                onPrefetch={prefetchPlaylist}
              />
            ))}
          </div>
          <div ref={sentinelRef} className={styles.sentinel} aria-hidden="true" />
          {isFetchingNextPage && (
            <p className={styles.message} aria-live="polite">
              {t('common.loading')}
            </p>
          )}
        </>
      )}
      {sortMenuAnchor && (
        <ContextMenu
          anchor={sortMenuAnchor}
          items={sortMenuItems}
          label={t('playlistsMosaicView.sortAriaLabel')}
          onClose={() => setSortMenuAnchor(null)}
        />
      )}
      {showCreate && <CreatePlaylistDialog onClose={() => setShowCreate(false)} />}
    </main>
  )
}
