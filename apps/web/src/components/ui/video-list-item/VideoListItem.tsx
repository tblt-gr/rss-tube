import type { MouseEvent, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { IconButton } from '@/components/ui/icon-button/IconButton.js'
import { VideoTextContent } from '@/components/ui/video-text-content/VideoTextContent.js'
import styles from './VideoListItem.module.css'

interface VideoListItemProps {
  video: Video
  onPlay: (video: Video) => void
  playButtonLabel: string
  titleButtonLabel?: string
  menuButtonLabel: string
  onMenuClick: (video: Video, anchor: HTMLElement) => void
  onNavigateToChannel: (youtubeId: string, name: string) => void
  titleContent?: ReactNode
  leading?: ReactNode
  overlay?: ReactNode
  compact?: boolean
  stopPropagation?: boolean
  thumbnailAlt?: string
  thumbnailAriaHidden?: boolean
  thumbnailTabIndex?: number
  menuExpanded?: boolean
  surfacePlayable?: boolean
}

export function VideoListItem({
  video,
  onPlay,
  playButtonLabel,
  titleButtonLabel,
  menuButtonLabel,
  onMenuClick,
  onNavigateToChannel,
  titleContent,
  leading,
  overlay,
  compact = false,
  stopPropagation,
  thumbnailAlt = '',
  thumbnailAriaHidden,
  thumbnailTabIndex,
  menuExpanded,
  surfacePlayable = false,
}: VideoListItemProps) {
  const { t } = useTranslation()
  const className = [
    styles.item,
    compact ? styles.compact : '',
    leading ? styles.withLeading : '',
    surfacePlayable ? styles.surfacePlayable : '',
  ]
    .filter(Boolean)
    .join(' ')
  const handleSurfaceClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!surfacePlayable) return
    const target = event.target as HTMLElement
    if (target.closest('button, a, [data-video-surface-exempt="true"]')) return
    onPlay(video)
  }

  return (
    <div className={className} onClick={handleSurfaceClick}>
      {leading}
      {video.thumbnailUrl ? (
        <button
          className={styles.thumbnailButton}
          type="button"
          onClick={() => onPlay(video)}
          aria-label={thumbnailAriaHidden ? undefined : playButtonLabel}
          aria-hidden={thumbnailAriaHidden}
          tabIndex={thumbnailTabIndex}
        >
          <span className={styles.thumbnailWrapper}>
            <img
              className={styles.thumbnail}
              src={video.thumbnailUrl}
              alt={thumbnailAlt}
              loading="lazy"
            />
            {overlay}
            {video.savedPosition != null && video.savedPosition > 0 && video.duration != null && (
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
                  style={{
                    width: `${Math.min(100, (video.savedPosition / video.duration) * 100)}%`,
                  }}
                />
              </div>
            )}
          </span>
        </button>
      ) : (
        <div className={styles.thumbnailPlaceholder} aria-hidden="true" />
      )}
      <VideoTextContent
        video={video}
        onPlay={onPlay}
        playButtonLabel={titleButtonLabel}
        onNavigateToChannel={onNavigateToChannel}
        titleContent={titleContent}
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
