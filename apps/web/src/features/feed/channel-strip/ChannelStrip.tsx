import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Channel } from '@shared/schemas/channel.schema'
import { ChannelAvatar } from '@/components/ui/channel-avatar/ChannelAvatar'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { useMediaQuery } from '@/hooks/use-media-query'
import styles from './ChannelStrip.module.css'

interface ChannelStripProps {
  channels: Channel[]
  selectedChannelId: number | null
  onSelect: (id: number) => void
}

export function ChannelStrip({ channels, selectedChannelId, onSelect }: ChannelStripProps) {
  const { t } = useTranslation()
  const isTouch = useMediaQuery('(hover: none) and (pointer: coarse)')
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const trackRef = useRef<HTMLDivElement | null>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)
  const showArrows = !isTouch

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const maxScroll = el.scrollWidth - el.clientWidth
    setCanScrollLeft(el.scrollLeft > 1)
    setCanScrollRight(maxScroll > 1 && el.scrollLeft < maxScroll - 1)
  }, [])

  useEffect(() => {
    if (!showArrows) return
    const el = scrollRef.current
    if (!el || typeof ResizeObserver === 'undefined') return

    updateScrollState()
    const observer = new ResizeObserver(updateScrollState)
    observer.observe(el)
    if (trackRef.current) observer.observe(trackRef.current)
    el.addEventListener('scroll', updateScrollState, { passive: true })
    return () => {
      observer.disconnect()
      el.removeEventListener('scroll', updateScrollState)
    }
  }, [showArrows, updateScrollState])

  const scrollByPage = (direction: -1 | 1) => {
    const el = scrollRef.current
    if (!el) return
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: 'smooth' })
  }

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
