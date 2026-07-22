import { Skeleton } from '@/components/skeleton/Skeleton'
import styles from './FeedSkeleton.module.css'
import { DEFAULT_FEED_COLUMNS, DEFAULT_PAGE_LIMIT } from '@shared/constants'
import { getResponsiveFeedColumnVars } from '@/lib/responsive-feed-columns'

interface FeedSkeletonProps {
  count?: number
  columnCount?: number
}

export function FeedSkeleton({
  count = DEFAULT_PAGE_LIMIT,
  columnCount = DEFAULT_FEED_COLUMNS,
}: FeedSkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={styles.grid}
      style={getResponsiveFeedColumnVars(columnCount)}
    >
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={styles.card} data-testid="feed-skeleton-card">
          <div className={styles.thumbnailWrapper}>
            <div data-testid="feed-skeleton-thumbnail" className={styles.thumbnail}>
              <Skeleton width="100%" height="100%" borderRadius="var(--border-radius-lg)" />
            </div>
          </div>
          <div className={styles.titleRow}>
            <span className={styles.avatar} data-testid="feed-skeleton-avatar">
              <Skeleton width="100%" height="100%" borderRadius="var(--border-radius-round)" />
            </span>
            <div className={styles.info}>
              <span data-testid="feed-skeleton-text">
                <Skeleton width="100%" height={16} />
              </span>
              <span data-testid="feed-skeleton-text">
                <Skeleton width="75%" height={16} />
              </span>
              <span data-testid="feed-skeleton-text">
                <Skeleton width="50%" height={14} />
              </span>
            </div>
            <span className={styles.menuSpacer} />
          </div>
        </div>
      ))}
    </div>
  )
}
