import type { Channel } from '@shared/schemas/channel.schema'
import { ChannelAvatar } from '@/components/ui/channel-avatar/ChannelAvatar'
import styles from './ChannelStrip.module.css'

interface ChannelStripProps {
  channels: Channel[]
  selectedChannelId: number | null
  onSelect: (id: number) => void
}

export function ChannelStrip({ channels, selectedChannelId, onSelect }: ChannelStripProps) {
  return (
    <div className={styles.strip} data-hscroll="true">
      {channels.map((channel) => {
        const active = channel.id === selectedChannelId
        return (
          <button
            key={channel.id}
            type="button"
            className={styles.item}
            aria-pressed={active}
            onClick={() => onSelect(channel.id)}
          >
            <ChannelAvatar
              name={channel.name}
              avatarUrl={channel.avatarUrl}
              className={`${styles.avatar}${active ? ` ${styles.avatarActive}` : ''}`}
            />
            <span className={styles.name}>{channel.name}</span>
          </button>
        )
      })}
    </div>
  )
}
