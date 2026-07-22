import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Skeleton } from '@/components/skeleton/Skeleton'
import { DEFAULT_FEED_COLUMNS } from '@shared/constants'
import { getResponsiveFeedColumnCount } from '@/lib/responsive-feed-columns'
import styles from './CarouselSkeleton.module.css'

const CARD_MIN_WIDTH = 280

interface CarouselSkeletonProps {
  count?: number
  columnCount?: number
}

export function CarouselSkeleton({
  count = DEFAULT_FEED_COLUMNS,
  columnCount = count,
}: CarouselSkeletonProps) {
  const trackRef = useRef<HTMLDivElement | null>(null)
  const [cardWidth, setCardWidth] = useState(CARD_MIN_WIDTH)

  useLayoutEffect(() => {
    const track = trackRef.current
    if (!track) return

    const measure = () => {
      const style = getComputedStyle(track)
      const padding = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0)
      const gap = parseFloat(style.columnGap) || 0
      const width = Math.max(0, track.clientWidth - padding)
      const visibleCards = getResponsiveFeedColumnCount(columnCount, width)
      const nextCardWidth =
        visibleCards > 0 ? (width - gap * (visibleCards - 1)) / visibleCards : CARD_MIN_WIDTH
      setCardWidth(Math.max(CARD_MIN_WIDTH, nextCardWidth || CARD_MIN_WIDTH))
    }

    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(track)
    return () => observer.disconnect()
  }, [columnCount])

  return (
    <div
      aria-hidden="true"
      className={styles.track}
      ref={trackRef}
      style={{ '--feed-card-width': `${cardWidth}px` } as CSSProperties}
    >
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={styles.card} data-testid="carousel-skeleton-card">
          <div className={styles.cardInner}>
            <div className={styles.thumbnailWrapper}>
              <div className={styles.thumbnail}>
                <Skeleton width="100%" height="100%" borderRadius="var(--border-radius-lg)" />
              </div>
            </div>
            <div className={styles.titleRow}>
              <span className={styles.avatar}>
                <Skeleton width="100%" height="100%" borderRadius="var(--border-radius-round)" />
              </span>
              <div className={styles.info}>
                <Skeleton width="100%" height={16} />
                <Skeleton width="75%" height={16} />
                <Skeleton width="50%" height={14} />
              </div>
              <span className={styles.menuSpacer} />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
