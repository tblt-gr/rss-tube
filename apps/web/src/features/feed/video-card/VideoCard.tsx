import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { formatRelativeDate } from '@/lib/relative-date'
import { formatViewCount } from '@/lib/format-view-count'
import { Icon } from '@/components/ui/icon/Icon'
import { usePlayerStore } from '@/stores/player-store'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check'
import { NowPlayingOverlay } from '@/features/player/now-playing-overlay/NowPlayingOverlay'
import { SubscribeConfirmDialog } from '@/components/ui/subscribe-confirm-dialog/SubscribeConfirmDialog'
import { highlightText } from '@/lib/highlight-text'
import { ChannelNameLink } from '@/components/ui/channel-name-link/ChannelNameLink'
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
  const { navigateToChannel, pendingChannel, clearPendingChannel } =
    useChannelNavigateWithSubscribeCheck()
  const currentVideoId = usePlayerStore((s) => s.currentVideo?.id)
  const storeIsPlaying = usePlayerStore((s) => s.isPlaying)
  const togglePlayback = usePlayerStore((s) => s.togglePlayback)
  const isCurrentVideo = currentVideoId === video.id
  const handlePlay = () => (isCurrentVideo ? togglePlayback() : onPlay(video))
  const thumbnailButtonLabel = isCurrentVideo
    ? storeIsPlaying
      ? t('player.pauseVideo', { title: video.title })
      : t('player.resumeVideo', { title: video.title })
    : video.title
  const titleButtonLabel = isCurrentVideo
    ? thumbnailButtonLabel
    : t('videoCard.playTitle', { title: video.title })

  return (
    <div className={`${styles.container}${menuOpen ? ` ${styles.menuOpen}` : ''}`}>
      <div className={styles.thumbnailArea}>
        <button
          className={styles.thumbnailWrapper}
          type="button"
          onClick={handlePlay}
          aria-label={thumbnailButtonLabel}
        >
          {video.thumbnailUrl && (
            <img className={styles.thumbnail} src={video.thumbnailUrl} alt="" loading="lazy" />
          )}

          {isCurrentVideo && <NowPlayingOverlay isPlaying={storeIsPlaying} />}

          {video.duration != null && video.savedPosition != null && video.savedPosition > 0 && (
            <div
              className={styles.progressBar}
              role="progressbar"
              aria-valuenow={video.savedPosition}
              aria-valuemin={0}
              aria-valuemax={video.duration}
              aria-label={t('videoCard.watchProgress')}
            >
              <div
                className={styles.progressFill}
                style={{ width: `${Math.min(100, (video.savedPosition / video.duration) * 100)}%` }}
              />
            </div>
          )}
        </button>

        {onHide && (
          <button
            className={`${styles.hoverButton} ${styles.hideButton}`}
            type="button"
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
            type="button"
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
            type="button"
            title={t('videoCard.addToQueueTitle')}
            aria-label={t('videoCard.addToQueueTitle')}
            onClick={() => onAddToQueue(video)}
          >
            <Icon name="queue-add" aria-hidden />
          </button>
        )}
      </div>

      <button
        className={styles.title}
        type="button"
        onClick={handlePlay}
        aria-label={titleButtonLabel}
      >
        {highlightQuery
          ? highlightText(video.title, highlightQuery).map((seg, i) =>
              seg.highlight ? <mark key={i}>{seg.text}</mark> : seg.text,
            )
          : video.title}
      </button>

      {onContextMenu && (
        <button
          className={styles.dotButton}
          type="button"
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
        <ChannelNameLink
          channelName={video.channelName}
          channelYoutubeId={video.channelYoutubeId}
          channelYoutubeUrl={video.channelYoutubeUrl}
          onNavigate={navigateToChannel}
          stopPropagation
        />
        <span className={styles.meta}>
          {video.viewCount != null && `${formatViewCount(video.viewCount, t)} · `}
          {formatRelativeDate(video.publishedAt, t)}
        </span>
      </div>

      {pendingChannel && (
        <SubscribeConfirmDialog
          channelName={pendingChannel.name}
          channelYoutubeId={pendingChannel.youtubeId}
          onClose={clearPendingChannel}
        />
      )}
    </div>
  )
}
