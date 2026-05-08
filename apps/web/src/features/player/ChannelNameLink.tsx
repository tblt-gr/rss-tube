import styles from './ChannelNameLink.module.css'

interface ChannelNameLinkProps {
  channelName: string
  channelYoutubeId: string | null
  channelYoutubeUrl: string | null
  onNavigate: (youtubeId: string, name: string) => void
}

export function ChannelNameLink({
  channelName,
  channelYoutubeId,
  channelYoutubeUrl,
  onNavigate,
}: ChannelNameLinkProps) {
  if (channelYoutubeId != null) {
    return (
      <button
        type="button"
        className={styles.channelName}
        onClick={() => onNavigate(channelYoutubeId, channelName)}
      >
        {channelName}
      </button>
    )
  }
  if (channelYoutubeUrl) {
    return (
      <a
        className={styles.channelName}
        href={channelYoutubeUrl}
        target="_blank"
        rel="noopener noreferrer"
      >
        {channelName}
      </a>
    )
  }
  return <span className={styles.channelName}>{channelName}</span>
}
