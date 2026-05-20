import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlaylistsPaginated, usePrefetchPlaylist } from '@/api/playlists'
import { PlaylistMosaicCard } from '@/components/ui/playlist-mosaic-card/PlaylistMosaicCard'
import { useSearchStore } from '@/stores/search-store'
import { useDebounce } from '@/hooks/use-debounce'
import { useSetSearchPlaceholder } from '@/hooks/use-search-placeholder'
import { useInfiniteScroll } from '@/hooks/use-infinite-scroll'
import { getPlaylistDisplayName } from '@/lib/playlist-display-name.js'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { Icon } from '@/components/ui/icon/Icon'
import { IconButton } from '@/components/ui/icon-button/IconButton.js'
import { CreatePlaylistDialog } from './dialogs/CreatePlaylistDialog'
import { PlaylistsMosaicViewSkeleton } from '@/components/skeleton/playlist/PlaylistsMosaicViewSkeleton'
import styles from './PlaylistsMosaicView.module.css'

type SortOrder = 'default' | 'az' | 'recentlyAdded'

interface PlaylistsMosaicViewProps {
  sidebarOpen?: boolean
}

export function PlaylistsMosaicView({ sidebarOpen = true }: PlaylistsMosaicViewProps) {
  const { t } = useTranslation()
  const {
    playlists,
    isLoading,
    error,
    fetchNextPage,
    hasNextPage = false,
    isFetchingNextPage = false,
  } = usePlaylistsPaginated()
  const sentinelRef = useInfiniteScroll(fetchNextPage, hasNextPage, isFetchingNextPage)
  const prefetchPlaylist = usePrefetchPlaylist()
  const searchQuery = useSearchStore((s) => s.searchQuery)
  const debouncedSearch = useDebounce(searchQuery, 200)
  const [sortOrder, setSortOrder] = useState<SortOrder>('default')
  const [sortMenuAnchor, setSortMenuAnchor] = useState<HTMLElement | null>(null)
  const [showCreate, setShowCreate] = useState(false)

  useSetSearchPlaceholder(t('playlistsMosaicView.searchPlaceholder'))

  const sortedPlaylists = useMemo(() => {
    const items = [...playlists]
    switch (sortOrder) {
      case 'az':
        return items.sort((a, b) =>
          getPlaylistDisplayName(a, t).localeCompare(getPlaylistDisplayName(b, t)),
        )
      case 'recentlyAdded':
        return items.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        )
      default:
        return items
    }
  }, [playlists, sortOrder, t])

  const filteredPlaylists = useMemo(() => {
    if (!debouncedSearch.trim()) return sortedPlaylists
    const q = debouncedSearch.toLowerCase()
    return sortedPlaylists.filter((p) => getPlaylistDisplayName(p, t).toLowerCase().includes(q))
  }, [sortedPlaylists, debouncedSearch, t])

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

  return (
    <main className={sidebarOpen ? styles.container : styles.containerNoMenu}>
      <div className={styles.header}>
        <h1 className={styles.title}>{t('playlistsMosaicView.title')}</h1>
        <IconButton
          icon="add-circle"
          label={t('playlistsMosaicView.addPlaylist')}
          onClick={() => setShowCreate(true)}
        />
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
        >
          {t('playlistsMosaicView.sortAriaLabel')}
          <Icon name="chevron-down" aria-hidden />
        </button>
      </div>
      {isLoading && <PlaylistsMosaicViewSkeleton />}
      {error && <p className={styles.message}>{t('playlistsMosaicView.error')}</p>}
      {!isLoading && !error && playlists.length === 0 && (
        <p className={styles.message}>{t('playlistsMosaicView.emptyState')}</p>
      )}
      {!isLoading && !error && playlists.length > 0 && filteredPlaylists.length === 0 && (
        <p className={styles.message} aria-live="polite">
          {t('search.noResults')}
        </p>
      )}
      {filteredPlaylists.length > 0 && (
        <>
          <div className={styles.grid}>
            {filteredPlaylists.map((playlist) => (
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
