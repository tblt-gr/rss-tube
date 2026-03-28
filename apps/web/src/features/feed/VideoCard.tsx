import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { formatRelativeDate } from '@/lib/relative-date'
import { Icon } from '@/components/Icon'
import styles from './VideoCard.module.css'

interface VideoCardProps {
  video: Video
  onPlay: (video: Video) => void
  onHide?: (video: Video) => void
  onWatchLater?: (video: Video) => void
  onSaveToPlaylist?: (video: Video) => void
  onContextMenu?: (video: Video, anchor: HTMLElement) => void
  menuOpen?: boolean
}

export function VideoCard({
  video,
  onPlay,
  onHide,
  onWatchLater,
  onSaveToPlaylist,
  onContextMenu,
  menuOpen,
}: VideoCardProps) {
  const { t } = useTranslation()

  const stopAndCall = (e: React.MouseEvent, fn?: (v: Video) => void) => {
    e.stopPropagation()
    fn?.(video)
  }

  return (
    <div className={`${styles.container}${menuOpen ? ` ${styles.menuOpen}` : ''}`}>
      <div className={styles.thumbnailWrapper} onClick={() => onPlay(video)}>
        {video.thumbnailUrl && (
          <img
            className={styles.thumbnail}
            src={video.thumbnailUrl}
            alt={video.title}
            loading="lazy"
          />
        )}

        {/* Hide */}
        <button
          className={`${styles.hoverButton} ${styles.hideButton}`}
          title={t('videoCard.hideTitle')}
          onClick={(e) => stopAndCall(e, onHide)}
        >
          <Icon name="hide" showStrikethrough aria-hidden />
        </button>

        {/* Watch Later */}
        <button
          className={`${styles.hoverButton} ${styles.watchLaterButton}`}
          title={t('videoCard.watchLaterTitle')}
          onClick={(e) => stopAndCall(e, onWatchLater)}
        >
          <Icon name="watch-later" aria-hidden />
        </button>

        {/* Save to Playlist */}
        <button
          className={`${styles.hoverButton} ${styles.saveToPlaylistButton}`}
          title={t('videoCard.saveToPlaylistTitle')}
          onClick={(e) => stopAndCall(e, onSaveToPlaylist)}
        >
          <Icon name="save-to-playlist" aria-hidden />
        </button>
      </div>

      <div className={styles.title}>{video.title}</div>

      {/* Three-dot menu */}
      <button
        className={styles.dotButton}
        onClick={(e) => {
          e.stopPropagation()
          onContextMenu?.(video, e.currentTarget)
        }}
      >
        <Icon name="more-vert" aria-hidden />
      </button>

      <div className={styles.info}>
        {video.channelYoutubeUrl ? (
          <a
            className={styles.channelName}
            href={video.channelYoutubeUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
          >
            {video.channelName}
          </a>
        ) : (
          <span className={styles.channelName}>{video.channelName}</span>
        )}
        <span className={styles.meta}>{formatRelativeDate(video.publishedAt, t)}</span>
      </div>
    </div>
  )
}
