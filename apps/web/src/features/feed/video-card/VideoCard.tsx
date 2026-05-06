import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { formatRelativeDate } from '@/lib/relative-date'
import { formatViewCount } from '@/lib/format-view-count'
import { Icon } from '@/components/ui/icon/Icon'
import { usePlayerStore } from '@/stores/player-store'
import { useChannelNavigate } from '@/hooks/use-channel-navigate'
import { Equalizer } from '@/features/player/equalizer/Equalizer'
import { highlightText } from '@/lib/highlight-text'
import styles from './VideoCard.module.css'

interface VideoCardProps {
  video: Video
  onPlay: (video: Video) => void
  onHide?: (video: Video) => void
  onWatchLater?: (video: Video) => void
  onAddToQueue?: (video: Video) => void
  onContextMenu?: (video: Video, anchor: HTMLElement) => void
  menuOpen?: boolean
  highlightQuery?: string
}

export function VideoCard({
  video,
  onPlay,
  onHide,
  onWatchLater,
  onAddToQueue,
  onContextMenu,
  menuOpen,
  highlightQuery,
}: VideoCardProps) {
  const { t } = useTranslation()
  const navigateToChannel = useChannelNavigate()
  const currentVideoId = usePlayerStore((s) => s.currentVideo?.id)
  const storeIsPlaying = usePlayerStore((s) => s.isPlaying)
  const togglePlayback = usePlayerStore((s) => s.togglePlayback)
  const isCurrentVideo = currentVideoId === video.id

  return (
    <div className={`${styles.container}${menuOpen ? ` ${styles.menuOpen}` : ''}`}>
      <div className={styles.thumbnailArea}>
        <button
          className={styles.thumbnailWrapper}
          onClick={() => (isCurrentVideo ? togglePlayback() : onPlay(video))}
          aria-label={isCurrentVideo ? t('player.nowPlaying') : video.title}
        >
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
              <div className={styles.nowPlayingOverlay}>{t('player.nowPlaying')}</div>
              <div className={styles.equalizerWrapper} aria-hidden="true">
                <Equalizer isPlaying={storeIsPlaying} />
              </div>
            </>
          )}
        </button>

        {onHide && (
          <button
            className={`${styles.hoverButton} ${styles.hideButton}`}
            title={t('videoCard.hideTitle')}
            aria-label={t('videoCard.hideTitle')}
            onClick={() => onHide(video)}
          >
            <Icon name="hide" aria-hidden />
          </button>
        )}

        {onWatchLater && (
          <button
            className={`${styles.hoverButton} ${styles.watchLaterButton}`}
            title={t('videoCard.watchLaterTitle')}
            aria-label={t('videoCard.watchLaterTitle')}
            onClick={() => onWatchLater(video)}
          >
            <Icon name="watch-later" aria-hidden />
          </button>
        )}

        {onAddToQueue && (
          <button
            className={`${styles.hoverButton} ${styles.addToQueueButton}`}
            title={t('videoCard.addToQueueTitle')}
            aria-label={t('videoCard.addToQueueTitle')}
            onClick={() => onAddToQueue(video)}
          >
            <Icon name="queue-add" aria-hidden />
          </button>
        )}
      </div>

      <div className={styles.title}>
        {highlightQuery
          ? highlightText(video.title, highlightQuery).map((seg, i) =>
              seg.highlight ? <mark key={i}>{seg.text}</mark> : seg.text,
            )
          : video.title}
      </div>

      {onContextMenu && (
        <button
          className={styles.dotButton}
          aria-label={t('videoCard.moreOptions')}
          onClick={(e) => {
            e.stopPropagation()
            onContextMenu(video, e.currentTarget)
          }}
        >
          <Icon name="more-vert" aria-hidden />
        </button>
      )}

      <div className={styles.info}>
        {video.channelYoutubeId != null ? (
          <button
            type="button"
            className={styles.channelName}
            onClick={(e) => {
              e.stopPropagation()
              navigateToChannel(video.channelYoutubeId!)
            }}
          >
            {video.channelName}
          </button>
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
