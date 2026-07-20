import { useTranslation } from 'react-i18next'
import type { Channel } from '@shared/schemas/channel.schema'
import { ChannelAvatar } from '@/components/ui/channel-avatar/ChannelAvatar'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { useMediaQuery } from '@/hooks/use-media-query'
import { useHorizontalScroll } from '@/hooks/use-horizontal-scroll'
import styles from './ChannelStrip.module.css'

interface ChannelStripProps {
  channels: Channel[]
  selectedChannelId: number | null
  onSelect: (id: number) => void
}

export function ChannelStrip({ channels, selectedChannelId, onSelect }: ChannelStripProps) {
  const { t } = useTranslation()
  const isTouch = useMediaQuery('(hover: none) and (pointer: coarse)')
  const showArrows = !isTouch
  const { scrollRef, trackRef, canScrollLeft, canScrollRight, scrollByPage } =
    useHorizontalScroll(showArrows)

  return (
    <div className={styles.shell}>
      {showArrows && canScrollLeft && (
        <IconButton
          className={`${styles.navButton} ${styles.navButtonLeft}`}
          label={t('feed.channelNavPrevious')}
          variant="transparent"
          size="sm"
          icon="chevron-left"
          onClick={() => scrollByPage(-1)}
        />
      )}
      <div
        ref={scrollRef}
        className={`${styles.strip} ${isTouch ? styles.stripTouch : styles.stripDesktop}`}
        data-hscroll={isTouch ? 'true' : undefined}
      >
        <div ref={trackRef} className={styles.track}>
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
      </div>
      {showArrows && canScrollRight && (
        <IconButton
          className={`${styles.navButton} ${styles.navButtonRight}`}
          label={t('feed.channelNavNext')}
          variant="transparent"
          size="sm"
          icon="chevron-right"
          onClick={() => scrollByPage(1)}
        />
      )}
    </div>
  )
}
