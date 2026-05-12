import styles from './ChannelNameLink.module.css'

interface ChannelNameLinkProps {
  channelName: string
  channelYoutubeId: string | null
  channelYoutubeUrl: string | null
  onNavigate: (youtubeId: string, name: string) => void
  className?: string
  ariaLabel?: string
  stopPropagation?: boolean
}

export function ChannelNameLink({
  channelName,
  channelYoutubeId,
  channelYoutubeUrl,
  onNavigate,
  className,
  ariaLabel,
  stopPropagation,
}: ChannelNameLinkProps) {
  const combinedClassName = `${styles.channelName}${className ? ` ${className}` : ''}`

  if (channelYoutubeId != null) {
    return (
      <button
        type="button"
        className={combinedClassName}
        aria-label={ariaLabel}
        data-video-surface-exempt="true"
        onClick={(e) => {
          if (stopPropagation) {
            e.stopPropagation()
          }
          onNavigate(channelYoutubeId, channelName)
        }}
      >
        {channelName}
      </button>
    )
  }
  if (channelYoutubeUrl) {
    return (
      <a
        className={combinedClassName}
        href={channelYoutubeUrl}
        target="_blank"
        rel="noopener noreferrer"
        data-video-surface-exempt="true"
        onClick={(e) => {
          if (stopPropagation) {
            e.stopPropagation()
          }
        }}
      >
        {channelName}
      </a>
    )
  }
  return (
    <span className={combinedClassName} data-video-surface-exempt="true">
      {channelName}
    </span>
  )
}
