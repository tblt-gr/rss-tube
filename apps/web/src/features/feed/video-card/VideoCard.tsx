import type { MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { usePlayerStore } from '@/stores/player-store.js'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check.js'
import { NowPlayingOverlay } from '@/features/player/now-playing-overlay/NowPlayingOverlay.js'
import { SubscribeConfirmDialog } from '@/components/ui/subscribe-confirm-dialog/SubscribeConfirmDialog.js'
import { highlightText } from '@/lib/highlight-text.js'
import { IconButton } from '@/components/ui/icon-button/IconButton.js'
import { VideoTextContent } from '@/components/ui/video-text-content/VideoTextContent.js'
import { VideoThumbnail } from '@/components/ui/video-thumbnail/VideoThumbnail.js'
import { isVideoSurfaceExempt } from '@/lib/is-video-surface-exempt.js'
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
  showChannelName?: boolean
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
  showChannelName = true,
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
  const titleContent = highlightQuery
    ? highlightText(video.title, highlightQuery).map((seg, i) =>
        seg.highlight ? <mark key={i}>{seg.text}</mark> : seg.text,
      )
    : video.title
  const handleSurfaceClick = (event: MouseEvent<HTMLDivElement>) => {
    if (isVideoSurfaceExempt(event.target)) return
    handlePlay()
  }

  return (
    <div
      className={`${styles.container}${menuOpen ? ` ${styles.menuOpen}` : ''}`}
      onClick={handleSurfaceClick}
    >
      <div className={styles.thumbnailArea}>
        <VideoThumbnail
          thumbnailUrl={video.thumbnailUrl}
          title={video.title}
          onClick={handlePlay}
          buttonLabel={thumbnailButtonLabel}
          overlay={isCurrentVideo ? <NowPlayingOverlay isPlaying={storeIsPlaying} /> : null}
          duration={video.duration}
          savedPosition={video.savedPosition}
          variant="feed"
        />

        {onHide && (
          <IconButton
            className={`${styles.hoverButton} ${styles.hideButton}`}
            variant="ghost"
            size="sm"
            icon="hide"
            label={t('videoCard.hideTitle')}
            onClick={(e) => {
              e.stopPropagation()
              onHide(video)
            }}
          />
        )}

        {onWatchLater && (
          <IconButton
            className={`${styles.hoverButton} ${styles.watchLaterButton}`}
            variant="ghost"
            size="sm"
            icon="watch-later"
            label={t('videoCard.watchLaterTitle')}
            onClick={(e) => {
              e.stopPropagation()
              onWatchLater(video)
            }}
          />
        )}

        {onAddToQueue && (
          <IconButton
            className={`${styles.hoverButton} ${styles.addToQueueButton}`}
            variant="ghost"
            size="sm"
            icon="queue-add"
            label={t('videoCard.addToQueueTitle')}
            onClick={(e) => {
              e.stopPropagation()
              onAddToQueue(video)
            }}
          />
        )}
      </div>

      <div className={styles.titleRow}>
        <VideoTextContent
          video={video}
          onPlay={handlePlay}
          playButtonLabel={titleButtonLabel}
          onNavigateToChannel={navigateToChannel}
          titleContent={titleContent}
          className={styles.info}
          titleButtonClassName={styles.titleButton}
          titleClassName={styles.title}
          channelClassName={styles.channel}
          metaClassName={styles.meta}
          stopPropagation
          showChannelName={showChannelName}
        />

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
