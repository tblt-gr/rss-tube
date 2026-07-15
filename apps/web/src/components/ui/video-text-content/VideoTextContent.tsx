import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { ChannelNameLink } from '@/components/ui/channel-name-link/ChannelNameLink'
import { formatRelativeDate } from '@/lib/relative-date'
import { formatViewCount } from '@/lib/format-view-count'
import { joinMetadata } from '@/lib/metadata'
import styles from './VideoTextContent.module.css'

interface VideoTextContentProps {
  video: Video
  onPlay: (video: Video) => void
  playButtonLabel?: string
  onNavigateToChannel: (youtubeId: string, name: string) => void
  titleContent?: ReactNode
  aboveTitle?: ReactNode
  className?: string
  titleButtonClassName?: string
  titleClassName?: string
  channelClassName?: string
  metaClassName?: string
  stopPropagation?: boolean
  showChannelName?: boolean
}

export function VideoTextContent({
  video,
  onPlay,
  playButtonLabel,
  onNavigateToChannel,
  titleContent,
  aboveTitle,
  className,
  titleButtonClassName,
  titleClassName,
  channelClassName,
  metaClassName,
  stopPropagation,
  showChannelName = true,
}: VideoTextContentProps) {
  const { t } = useTranslation()
  const metadata = joinMetadata([
    video.viewCount != null ? formatViewCount(video.viewCount, t) : null,
    formatRelativeDate(video.publishedAt, t),
  ])

  return (
    <div className={`${styles.root}${className ? ` ${className}` : ''}`}>
      {aboveTitle}
      <button
        type="button"
        className={`${styles.titleButton}${titleButtonClassName ? ` ${titleButtonClassName}` : ''}`}
        onClick={() => onPlay(video)}
        aria-label={playButtonLabel}
      >
        <span
          className={`${styles.title}${titleClassName ? ` ${titleClassName}` : ''}`}
          title={video.title}
        >
          {titleContent ?? video.title}
        </span>
      </button>
      {showChannelName && (
        <ChannelNameLink
          channelName={video.channelName}
          channelYoutubeId={video.channelYoutubeId}
          channelYoutubeUrl={video.channelYoutubeUrl}
          onNavigate={onNavigateToChannel}
          stopPropagation={stopPropagation}
          className={`${styles.channel}${channelClassName ? ` ${channelClassName}` : ''}`}
        />
      )}
      <span className={`${styles.meta}${metaClassName ? ` ${metaClassName}` : ''}`}>
        {metadata}
      </span>
    </div>
  )
}
