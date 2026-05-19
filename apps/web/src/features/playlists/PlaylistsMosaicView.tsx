import { useTranslation } from 'react-i18next'
import { usePlaylists, usePrefetchPlaylist } from '@/api/playlists'
import { PlaylistMosaicCard } from '@/components/ui/playlist-mosaic-card/PlaylistMosaicCard'
import styles from './PlaylistsMosaicView.module.css'

interface PlaylistsMosaicViewProps {
  sidebarOpen?: boolean
}

export function PlaylistsMosaicView({ sidebarOpen = true }: PlaylistsMosaicViewProps) {
  const { t } = useTranslation()
  const { data: playlists = [], isLoading, error } = usePlaylists()
  const prefetchPlaylist = usePrefetchPlaylist()

  return (
    <main className={sidebarOpen ? styles.container : styles.containerNoMenu}>
      <h1 className={styles.title}>{t('playlistsMosaicView.title')}</h1>
      {isLoading && <p className={styles.message}>{t('playlistsMosaicView.loading')}</p>}
      {error && <p className={styles.message}>{t('playlistsMosaicView.error')}</p>}
      {!isLoading && !error && playlists.length === 0 && (
        <p className={styles.message}>{t('playlistsMosaicView.emptyState')}</p>
      )}
      {playlists.length > 0 && (
        <div className={styles.grid}>
          {playlists.map((playlist) => (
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
