import type { MouseEvent, ReactNode } from 'react'
import type { Video } from '@shared/schemas/video.schema'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { VideoTextContent } from '@/components/ui/video-text-content/VideoTextContent'
import { VideoThumbnail } from '@/components/ui/video-thumbnail/VideoThumbnail'
import { isVideoSurfaceExempt } from '@/lib/is-video-surface-exempt'
import styles from './VideoListItem.module.css'

interface VideoListItemProps {
  video: Video
  className?: string
  onPlay: (video: Video) => void
  playButtonLabel: string
  titleButtonLabel?: string
  menuButtonLabel: string
  onMenuClick: (video: Video, anchor: HTMLElement) => void
  onNavigateToChannel: (youtubeId: string, name: string) => void
  titleContent?: ReactNode
  aboveTitle?: ReactNode
  leading?: ReactNode
  overlay?: ReactNode
  compact?: boolean
  stopPropagation?: boolean
  thumbnailAlt?: string
  thumbnailAriaHidden?: boolean
  thumbnailTabIndex?: number
  menuExpanded?: boolean
  surfacePlayable?: boolean
  largeThumbnail?: boolean
}

export function VideoListItem({
  video,
  className,
  onPlay,
  playButtonLabel,
  titleButtonLabel,
  menuButtonLabel,
  onMenuClick,
  onNavigateToChannel,
  titleContent,
  aboveTitle,
  leading,
  overlay,
  compact = false,
  stopPropagation,
  thumbnailAlt = '',
  thumbnailAriaHidden,
  thumbnailTabIndex,
  menuExpanded,
  surfacePlayable = false,
  largeThumbnail = false,
}: VideoListItemProps) {
  const itemClassName = [
    styles.item,
    compact ? styles.compact : '',
    largeThumbnail ? styles.largeThumbnail : '',
    leading ? styles.withLeading : '',
    surfacePlayable ? styles.surfacePlayable : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ')
  const handleSurfaceClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!surfacePlayable) return
    if (isVideoSurfaceExempt(event.target)) return
    onPlay(video)
  }

  return (
    <div className={itemClassName} onClick={handleSurfaceClick}>
      {leading}
      <VideoThumbnail
        thumbnailUrl={video.thumbnailUrl}
        title={video.title}
        onClick={() => onPlay(video)}
        buttonLabel={playButtonLabel}
        overlay={overlay}
        duration={video.duration}
        savedPosition={video.savedPosition}
        alt={thumbnailAlt}
        ariaHidden={thumbnailAriaHidden}
        tabIndex={thumbnailTabIndex}
        variant={largeThumbnail ? 'large' : compact ? 'compact' : 'default'}
      />
      <VideoTextContent
        video={video}
        onPlay={onPlay}
        playButtonLabel={titleButtonLabel}
        onNavigateToChannel={onNavigateToChannel}
        titleContent={titleContent}
        aboveTitle={aboveTitle}
        className={styles.details}
        titleClassName={styles.title}
        stopPropagation={stopPropagation}
      />
      <IconButton
        className={styles.menuButton}
        label={menuButtonLabel}
        aria-haspopup="menu"
        aria-expanded={menuExpanded}
        onClick={(e) => {
          e.stopPropagation()
          onMenuClick(video, e.currentTarget)
        }}
        icon="more-vert"
      />
    </div>
  )
}
