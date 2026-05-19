import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlaylists, usePrefetchPlaylist } from '@/api/playlists'
import { PlaylistMosaicCard } from '@/components/ui/playlist-mosaic-card/PlaylistMosaicCard'
import { useSearchStore } from '@/stores/search-store'
import { useDebounce } from '@/hooks/use-debounce'
import { useSetSearchPlaceholder } from '@/hooks/use-search-placeholder'
import { getPlaylistDisplayName } from '@/lib/playlist-display-name.js'
import styles from './PlaylistsMosaicView.module.css'

interface PlaylistsMosaicViewProps {
  sidebarOpen?: boolean
}

export function PlaylistsMosaicView({ sidebarOpen = true }: PlaylistsMosaicViewProps) {
  const { t } = useTranslation()
  const { data: playlists = [], isLoading, error } = usePlaylists()
  const prefetchPlaylist = usePrefetchPlaylist()
  const searchQuery = useSearchStore((s) => s.searchQuery)
  const debouncedSearch = useDebounce(searchQuery, 200)

  useSetSearchPlaceholder(t('playlistsMosaicView.searchPlaceholder'))

  const filteredPlaylists = useMemo(() => {
    if (!debouncedSearch.trim()) return playlists
    const q = debouncedSearch.toLowerCase()
    return playlists.filter((p) => getPlaylistDisplayName(p, t).toLowerCase().includes(q))
  }, [playlists, debouncedSearch, t])

  return (
    <main className={sidebarOpen ? styles.container : styles.containerNoMenu}>
      <h1 className={styles.title}>{t('playlistsMosaicView.title')}</h1>
      {isLoading && <p className={styles.message}>{t('playlistsMosaicView.loading')}</p>}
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
        <div className={styles.grid}>
          {filteredPlaylists.map((playlist) => (
            <PlaylistMosaicCard
              key={playlist.slug}
              playlist={playlist}
              onPrefetch={prefetchPlaylist}
            />
          ))}
        </div>
      )}
    </main>
  )
}
