import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { formatRelativeDate } from '@/lib/relative-date.js'
import { formatViewCount } from '@/lib/format-view-count.js'
import { usePlayerStore } from '@/stores/player-store.js'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check.js'
import { NowPlayingOverlay } from '@/features/player/now-playing-overlay/NowPlayingOverlay.js'
import { SubscribeConfirmDialog } from '@/components/ui/subscribe-confirm-dialog/SubscribeConfirmDialog.js'
import { highlightText } from '@/lib/highlight-text.js'
import { ChannelNameLink } from '@/components/ui/channel-name-link/ChannelNameLink.js'
import { IconButton } from '@/components/ui/icon-button/IconButton.js'
import { joinMetadata, METADATA_SEPARATOR } from '@/lib/metadata.js'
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
  const videoMetadata = joinMetadata([
    video.viewCount != null ? formatViewCount(video.viewCount, t) : null,
    formatRelativeDate(video.publishedAt, t),
  ])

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
          <IconButton
            className={`${styles.hoverButton} ${styles.hideButton}`}
            variant="ghost"
            size="sm"
            icon="hide"
            label={t('videoCard.hideTitle')}
            onClick={() => onHide(video)}
          />
        )}

        {onWatchLater && (
          <IconButton
            className={`${styles.hoverButton} ${styles.watchLaterButton}`}
            variant="ghost"
            size="sm"
            icon="watch-later"
            label={t('videoCard.watchLaterTitle')}
            onClick={() => onWatchLater(video)}
          />
        )}

        {onAddToQueue && (
          <IconButton
            className={`${styles.hoverButton} ${styles.addToQueueButton}`}
            variant="ghost"
            size="sm"
            icon="queue-add"
            label={t('videoCard.addToQueueTitle')}
            onClick={() => onAddToQueue(video)}
          />
        )}
      </div>

      <div className={styles.titleRow}>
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
          <IconButton
            className={styles.dotButton}
            icon="more-vert"
            size="sm"
            label={t('videoCard.moreOptions')}
            onClick={(e) => {
              e.stopPropagation()
              onContextMenu(video, e.currentTarget)
            }}
          />
        )}
      </div>

      <div className={styles.info}>
        <ChannelNameLink
          channelName={video.channelName}
          channelYoutubeId={video.channelYoutubeId}
          channelYoutubeUrl={video.channelYoutubeUrl}
          onNavigate={navigateToChannel}
          stopPropagation
        />
        <span className={styles.meta}>{` ${METADATA_SEPARATOR} ${videoMetadata}`}</span>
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
