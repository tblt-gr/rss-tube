import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type { Playlist } from '@shared/schemas/playlist.schema.ts'
import { playlistDetailQueryOptions } from '@/api/playlists.ts'
import { getPlaylistDisplayName } from '@/lib/playlist-display-name.ts'
import { formatRelativeDate } from '@/lib/relative-date.ts'
import { PLAYER_STATE, usePlayerStore } from '@/stores/player-store.ts'
import { Icon } from '@/components/ui/icon/Icon.tsx'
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
  const [dominantColor, setDominantColor] = useState<{ r: number; g: number; b: number } | null>(
    null,
  )
  const probeRef = useRef<HTMLImageElement | null>(null)

  function handleImageLoad(e: React.SyntheticEvent<HTMLImageElement>) {
    const src = e.currentTarget.src
    const probe = new Image()
    probeRef.current = probe
    probe.crossOrigin = 'anonymous'
    probe.onerror = () => {
      probeRef.current = null
    }
    probe.onload = () => {
      probeRef.current = null
      try {
        const canvas = document.createElement('canvas')
        canvas.width = 16
        canvas.height = 16
        const ctx = canvas.getContext('2d')!
        ctx.drawImage(probe, 0, 0, 16, 16)
        const data = ctx.getImageData(0, 0, 16, 16).data
        let r = 0,
          g = 0,
          b = 0
        for (let i = 0; i < data.length; i += 4) {
          r += data[i]
          g += data[i + 1]
          b += data[i + 2]
        }
        const count = 16 * 16
        setDominantColor({
          r: Math.round(r / count),
          g: Math.round(g / count),
          b: Math.round(b / count),
        })
      } catch {
        // canvas tainted
      }
    }
    probe.src = src
  }

  async function handlePlay() {
    const data = await queryClient.fetchQuery(playlistDetailQueryOptions(playlist.slug))
    if (!data.videos.length) return
    const videos = data.videos.map((item) => item.video)
    setQueue(videos, displayName)
    play(videos[0])
    setPlayerState(PLAYER_STATE.FULLSCREEN)
  }

  const stackStyle = dominantColor
    ? ({
        '--stack-color-far': `rgba(${dominantColor.r}, ${dominantColor.g}, ${dominantColor.b}, 0.6)`,
        '--stack-color-near': `rgba(${dominantColor.r}, ${dominantColor.g}, ${dominantColor.b}, 0.8)`,
      } as React.CSSProperties)
    : undefined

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
              onLoad={handleImageLoad}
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
