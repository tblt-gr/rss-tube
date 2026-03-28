import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { formatRelativeDate } from '@/lib/relative-date'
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
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5Zm0 12.5c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5Zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3Z" />
            <line x1="3" y1="21" x2="21" y2="3" stroke="currentColor" strokeWidth="2" />
          </svg>
        </button>

        {/* Watch Later */}
        <button
          className={`${styles.hoverButton} ${styles.watchLaterButton}`}
          title={t('videoCard.watchLaterTitle')}
          onClick={(e) => stopAndCall(e, onWatchLater)}
        >
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2Zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8Zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67V7Z" />
          </svg>
        </button>

        {/* Save to Playlist */}
        <button
          className={`${styles.hoverButton} ${styles.saveToPlaylistButton}`}
          title={t('videoCard.saveToPlaylistTitle')}
          onClick={(e) => stopAndCall(e, onSaveToPlaylist)}
        >
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M14 10H2v2h12v-2Zm0-4H2v2h12V6Zm4 8v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4ZM2 16h8v-2H2v2Z" />
          </svg>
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
        <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18">
          <path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2Zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2Zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2Z" />
        </svg>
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
