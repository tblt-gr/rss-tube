import { Skeleton } from '@/components/skeleton/Skeleton'
import { DEFAULT_FEED_COLUMNS } from '@shared/constants'
import { getResponsiveFeedColumnVars } from '@/lib/responsive-feed-columns'
import styles from './CarouselSkeleton.module.css'

interface CarouselSkeletonProps {
  count?: number
  columnCount?: number
}

export function CarouselSkeleton({
  count = DEFAULT_FEED_COLUMNS,
  columnCount = count,
}: CarouselSkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={styles.track}
      style={getResponsiveFeedColumnVars(columnCount)}
    >
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={styles.card} data-testid="carousel-skeleton-card">
          <div className={styles.thumbnailWrapper}>
            <div className={styles.thumbnail}>
              <Skeleton width="100%" height="100%" borderRadius="var(--border-radius-lg)" />
            </div>
          </div>
          <div className={styles.info}>
            <Skeleton width="100%" height={14} />
            <Skeleton width="75%" height={14} />
            <Skeleton width="50%" height={12} />
          </div>
        </div>
      ))}
    </div>
  )
}
