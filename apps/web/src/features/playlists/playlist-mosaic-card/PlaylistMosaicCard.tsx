import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type { Playlist } from '@shared/schemas/playlist.schema'
import { playlistDetailQueryOptions } from '@/api/playlists'
import { getPlaylistDisplayName } from '@/lib/playlist-display-name'
import { formatRelativeDate } from '@/lib/relative-date'
import { PLAYER_STATE, usePlayerStore } from '@/stores/player-store'
import { useDominantColor } from '@/hooks/use-dominant-color'
import { Icon } from '@/components/ui/icon/Icon'
import styles from './PlaylistMosaicCard.module.css'

interface PlaylistMosaicCardProps {
  playlist: Playlist
  onPrefetch: (slug: string) => void
}

export function PlaylistMosaicCard({ playlist, onPrefetch }: PlaylistMosaicCardProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const play = usePlayerStore((s) => s.play)
  const setQueue = usePlayerStore((s) => s.setQueue)
  const setPlayerState = usePlayerStore((s) => s.setPlayerState)
  const displayName = getPlaylistDisplayName(playlist, t)
  const dominantColor = useDominantColor(playlist.thumbnailUrl ?? undefined)

  async function handlePlay() {
    const data = await queryClient.fetchQuery(playlistDetailQueryOptions(playlist.slug))
    if (!data.videos.length) return
    const videos = data.videos.map((item) => item.video)
    setQueue(videos, displayName, playlist.slug)
    play(videos[0])
    setPlayerState(PLAYER_STATE.FULLSCREEN)
  }

  const stackStyle = {
    '--stack-color-far': `rgba(${dominantColor}, 0.6)`,
    '--stack-color-near': `rgba(${dominantColor}, 0.8)`,
  } as React.CSSProperties

  return (
    <div className={styles.card}>
      <div
        className={styles.stackWrapper}
        style={stackStyle}
        onPointerEnter={() => onPrefetch(playlist.slug)}
      >
        <div className={styles.stackLayer} />
        <div className={styles.stackLayer} />
        <button
          type="button"
          className={styles.thumbnailButton}
          onClick={handlePlay}
          aria-label={t('playlistMosaicCard.playAriaLabel', { name: displayName })}
        >
          {playlist.thumbnailUrl ? (
            <img
              className={styles.thumbnail}
              src={playlist.thumbnailUrl}
              alt=""
              loading="lazy"
            />
          ) : (
            <span className={styles.placeholder} />
          )}
          <span className={styles.playOverlay} aria-hidden="true">
            <Icon name="play" aria-hidden />
            <span>{t('playlistView.playAllText')}</span>
          </span>
          <span className={styles.countOverlay} aria-hidden="true">
            <Icon name="playlist" aria-hidden />
            <span>{t('playlistView.videoCount', { count: playlist.videoCount ?? 0 })}</span>
          </span>
        </button>
      </div>
      <div className={styles.cardBody}>
        <p className={styles.title}>{displayName}</p>
        {playlist.updatedAt && (
          <p className={styles.updatedAt}>
            {t('playlistMosaicCard.updatedAt', {
              date: formatRelativeDate(playlist.updatedAt, t),
            })}
          </p>
        )}
        <Link to={`/playlists/${playlist.slug}`} className={styles.viewLink}>
          {t('playlistMosaicCard.viewPlaylist')}
        </Link>
      </div>
    </div>
  )
}
