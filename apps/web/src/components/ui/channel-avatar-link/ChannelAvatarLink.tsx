import { ChannelAvatar } from '@/components/ui/channel-avatar/ChannelAvatar'

interface ChannelAvatarLinkProps {
  name: string
  avatarUrl: string | null | undefined
  channelYoutubeId: string | null
  channelYoutubeUrl: string | null
  onNavigate: (youtubeId: string, name: string) => void
  className?: string
  avatarClassName?: string
  ariaLabel?: string
  stopPropagation?: boolean
}

export function ChannelAvatarLink({
  name,
  avatarUrl,
  channelYoutubeId,
  channelYoutubeUrl,
  onNavigate,
  className,
  avatarClassName,
  ariaLabel,
  stopPropagation,
}: ChannelAvatarLinkProps) {
  const avatar = <ChannelAvatar name={name} avatarUrl={avatarUrl} className={avatarClassName} />

  if (channelYoutubeId != null) {
    return (
      <button
        type="button"
        className={className}
        aria-label={ariaLabel}
        data-video-surface-exempt="true"
        onClick={(e) => {
          if (stopPropagation) e.stopPropagation()
          onNavigate(channelYoutubeId, name)
        }}
      >
        {avatar}
      </button>
    )
  }
  if (channelYoutubeUrl) {
    return (
      <a
        className={className}
        href={channelYoutubeUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={ariaLabel}
        data-video-surface-exempt="true"
        onClick={(e) => {
          if (stopPropagation) e.stopPropagation()
        }}
      >
        {avatar}
      </a>
    )
  }
  return <div className={className}>{avatar}</div>
}
