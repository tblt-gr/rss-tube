import { useMemo, useState, type CSSProperties, type MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { usePlayerStore } from '@/stores/player-store'
import { useDominantColor, isColorNearBackground } from '@/hooks/use-dominant-color'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check'
import { NowPlayingOverlay } from '@/features/player/now-playing-overlay/NowPlayingOverlay'
import { SubscribeConfirmDialog } from '@/features/player/subscribe-confirm-dialog/SubscribeConfirmDialog'
import { highlightText } from '@/lib/highlight-text'
import { ChannelAvatarLink } from '@/components/ui/channel-avatar-link/ChannelAvatarLink'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { VideoTextContent } from '@/components/ui/video-text-content/VideoTextContent'
import { VideoThumbnail } from '@/components/ui/video-thumbnail/VideoThumbnail'
import { isVideoSurfaceExempt } from '@/lib/is-video-surface-exempt'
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
  dimHidden?: boolean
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
  dimHidden = true,
}: VideoCardProps) {
  const { t } = useTranslation()
  const [hovered, setHovered] = useState(false)
  const dominantColor = useDominantColor(video.thumbnailUrl ?? undefined, hovered)
  const tinted = useMemo(() => !isColorNearBackground(dominantColor), [dominantColor])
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
      className={`grow-hover-surface ${styles.container}${menuOpen ? ` ${styles.menuOpen}` : ''}${
        dimHidden && video.isHidden ? ` ${styles.hidden}` : ''
      }`}
      style={{ '--dominant-color': dominantColor } as CSSProperties}
      data-tinted={tinted}
      onPointerEnter={() => setHovered(true)}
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
            variant="blurred"
            size="sm"
            icon={video.isHidden ? 'unhide' : 'hide'}
            label={t(video.isHidden ? 'videoCard.unhideTitle' : 'videoCard.hideTitle')}
            onClick={(e) => {
              e.stopPropagation()
              onHide(video)
            }}
          />
        )}

        {onWatchLater && (
          <IconButton
            className={`${styles.hoverButton} ${styles.watchLaterButton}`}
            variant="blurred"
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
            variant="blurred"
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

      <div className={`${styles.titleRow}${!showChannelName ? ` ${styles.titleRowNoAvatar}` : ''}`}>
        {showChannelName && (
          <ChannelAvatarLink
            name={video.channelName}
            avatarUrl={video.channelAvatarUrl}
            channelYoutubeId={video.channelYoutubeId}
            channelYoutubeUrl={video.channelYoutubeUrl}
            onNavigate={navigateToChannel}
            className={styles.channelAvatarButton}
            avatarClassName={styles.channelAvatar}
            ariaLabel={t('player.goToChannel', { name: video.channelName })}
            stopPropagation
          />
        )}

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
            size="md"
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
