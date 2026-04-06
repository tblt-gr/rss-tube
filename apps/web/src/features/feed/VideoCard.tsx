import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { formatRelativeDate } from '@/lib/relative-date'
import { formatViewCount } from '@/lib/format-view-count'
import { Icon } from '@/components/Icon'
import { usePlayerStore } from '@/stores/playerStore'
import { Equalizer } from '@/components/player/equalizer'
import styles from './VideoCard.module.css'

interface VideoCardProps {
  video: Video
  onPlay: (video: Video) => void
  onHide?: (video: Video) => void
  onWatchLater?: (video: Video) => void
  onAddToQueue?: (video: Video) => void
  onContextMenu?: (video: Video, anchor: HTMLElement) => void
  menuOpen?: boolean
}

export function VideoCard({
  video,
  onPlay,
  onHide,
  onWatchLater,
  onAddToQueue,
  onContextMenu,
  menuOpen,
}: VideoCardProps) {
  const { t } = useTranslation()
  const currentVideoId = usePlayerStore((s) => s.currentVideo?.id)
  const storeIsPlaying = usePlayerStore((s) => s.isPlaying)
  const togglePlayback = usePlayerStore((s) => s.togglePlayback)
  const isCurrentVideo = currentVideoId === video.id

  const stopAndCall = (e: React.MouseEvent, fn?: (v: Video) => void) => {
    e.stopPropagation()
    fn?.(video)
  }

  return (
    <div className={`${styles.container}${menuOpen ? ` ${styles.menuOpen}` : ''}`}>
      <div className={styles.thumbnailWrapper} onClick={(e) => {
        if ((e.target as Element).closest('button')) return
        isCurrentVideo ? togglePlayback() : onPlay(video)
      }}>
        {video.thumbnailUrl && (
          <img
            className={styles.thumbnail}
            src={video.thumbnailUrl}
            alt={video.title}
            loading="lazy"
          />
        )}

        {isCurrentVideo && (
          <>
            <div className={styles.nowPlayingOverlay}>
              {t('player.nowPlaying')}
            </div>
            <div className={styles.equalizerWrapper} aria-hidden="true">
              <Equalizer isPlaying={storeIsPlaying} />
            </div>
          </>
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

        {/* Add to Queue */}
        <button
          className={`${styles.hoverButton} ${styles.addToQueueButton}`}
          title={t('videoCard.addToQueueTitle')}
          aria-label={t('videoCard.addToQueueTitle')}
          onClick={(e) => stopAndCall(e, onAddToQueue)}
        >
          <Icon name="queue-add" aria-hidden />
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
        <span className={styles.meta}>
          {video.viewCount != null && `${formatViewCount(video.viewCount, t)} · `}
          {formatRelativeDate(video.publishedAt, t)}
        </span>
      </div>
    </div>
  )
}
