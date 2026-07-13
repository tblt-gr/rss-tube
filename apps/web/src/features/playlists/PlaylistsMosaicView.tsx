import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlaylistsPaginated, usePrefetchPlaylist } from '@/api/playlists'
import { useSettings } from '@/api/settings'
import { getPreferredFeedColumns } from '@/lib/feed-columns-cache'
import { PlaylistMosaicCard } from '@/features/playlists/playlist-mosaic-card/PlaylistMosaicCard'
import { useSearchStore } from '@/stores/search-store'
import { useSetSearchPlaceholder } from '@/hooks/use-search-placeholder'
import { useInfiniteScroll } from '@/hooks/use-infinite-scroll'
import { Button } from '@/components/ui/button/Button'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { useMediaQuery } from '@/hooks/use-media-query'
import { BREAKPOINT_QUERY } from '@/lib/breakpoints'
import { DropdownSelect } from '@/components/ui/dropdown-select/DropdownSelect'
import { EmptyState } from '@/components/ui/empty-state/EmptyState'
import { getPlaylistDisplayName } from '@/lib/playlist-display-name'
import { getResponsiveFeedColumnVars } from '@/lib/responsive-feed-columns'
import { compareTextInsensitive } from '@/lib/text-sort'
import { CreatePlaylistDialog } from '@/features/playlists/dialogs/CreatePlaylistDialog'
import { PlaylistsMosaicViewSkeleton } from '@/components/skeleton/playlist/PlaylistsMosaicViewSkeleton'
import { PageContainer } from '@/components/layout/page-container/PageContainer'
import styles from './PlaylistsMosaicView.module.css'

type SortOrder = 'default' | 'az' | 'recentlyAdded'

interface PlaylistsMosaicViewProps {
  sidebarOpen?: boolean
}

export function PlaylistsMosaicView({ sidebarOpen = true }: PlaylistsMosaicViewProps) {
  const { t } = useTranslation()
  const searchQuery = useSearchStore((s) => s.searchQuery)
  const [sortOrder, setSortOrder] = useState<SortOrder>('default')
  const systemTypes = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) return undefined
    const types: Array<'WATCH_LATER' | 'LIKES'> = []
    if (t('playlist.watchLaterName').toLowerCase().includes(query)) types.push('WATCH_LATER')
    if (t('playlist.likesName').toLowerCase().includes(query)) types.push('LIKES')
    return types.length > 0 ? types : undefined
  }, [searchQuery, t])
  const {
    playlists,
    isLoading,
    error,
    fetchNextPage,
    hasNextPage = false,
    isFetchingNextPage = false,
    total,
  } = usePlaylistsPaginated({
    q: searchQuery.trim() || undefined,
    sort: sortOrder,
    systemTypes,
  })
  const { data: settings } = useSettings()
  const columnCount = getPreferredFeedColumns(settings?.feedColumns)
  const sentinelRef = useInfiniteScroll(fetchNextPage, hasNextPage, isFetchingNextPage)
  const prefetchPlaylist = usePrefetchPlaylist()
  const [showCreate, setShowCreate] = useState(false)
  const isMobile = useMediaQuery(BREAKPOINT_QUERY.sm)

  useSetSearchPlaceholder(t('playlistsMosaicView.searchPlaceholder'))
  const displayedPlaylists = useMemo(() => {
    if (sortOrder !== 'az') return playlists
    return [...playlists].sort((a, b) =>
      compareTextInsensitive(getPlaylistDisplayName(a, t), getPlaylistDisplayName(b, t)),
    )
  }, [playlists, sortOrder, t])

  return (
    <PageContainer sidebarOpen={sidebarOpen} mobileFlushTop>
      <div className={styles.header}>
        <h1 className={styles.title}>
          {t('playlistsMosaicView.title')}
          {total !== undefined && <span className={styles.count}>({total})</span>}
        </h1>
        {isMobile ? (
          <IconButton
            icon="add-circle"
            label={t('playlistsMosaicView.addPlaylist')}
            onClick={() => setShowCreate(true)}
          />
        ) : (
          <Button icon="add-circle" onClick={() => setShowCreate(true)}>
            {t('playlistsMosaicView.addPlaylist')}
          </Button>
        )}
      </div>
      <div className={styles.toolbar}>
        <DropdownSelect
          value={sortOrder}
          options={[
            { value: 'default', label: t('playlistsMosaicView.sort.default') },
            { value: 'az', label: t('playlistsMosaicView.sort.az') },
            { value: 'recentlyAdded', label: t('playlistsMosaicView.sort.recentlyAdded') },
          ]}
          onChange={setSortOrder}
          ariaLabel={t('playlistsMosaicView.sortAriaLabel')}
        />
      </div>
      {(isLoading || error) && <PlaylistsMosaicViewSkeleton columnCount={columnCount} />}
      {!isLoading && !error && displayedPlaylists.length === 0 && (
        <EmptyState
          icon="playlist"
          title={searchQuery.trim() ? t('search.noResults') : t('playlistsMosaicView.emptyState')}
        />
      )}
      {displayedPlaylists.length > 0 && (
        <>
          <div className={styles.grid} style={getResponsiveFeedColumnVars(columnCount)}>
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
      {showCreate && <CreatePlaylistDialog onClose={() => setShowCreate(false)} />}
    </PageContainer>
  )
}
