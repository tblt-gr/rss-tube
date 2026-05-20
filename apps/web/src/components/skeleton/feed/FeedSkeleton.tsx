import { Skeleton } from '../Skeleton'
import styles from './FeedSkeleton.module.css'
import { DEFAULT_PAGE_LIMIT } from '@shared/constants'

interface FeedSkeletonProps {
  count?: number
}

export function FeedSkeleton({ count = DEFAULT_PAGE_LIMIT }: FeedSkeletonProps) {
  return (
    <div aria-hidden="true" className={styles.grid}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={styles.card} data-testid="feed-skeleton-card">
          <div className={styles.thumbnailWrapper}>
            <div data-testid="feed-skeleton-thumbnail" className={styles.thumbnail}>
              <Skeleton width="100%" height="100%" borderRadius="var(--border-radius-lg)" />
            </div>
          </div>
          <div className={styles.info}>
            <span data-testid="feed-skeleton-text">
              <Skeleton width="100%" height={14} />
            </span>
            <span data-testid="feed-skeleton-text">
              <Skeleton width="75%" height={14} />
            </span>
            <span data-testid="feed-skeleton-text">
              <Skeleton width="50%" height={12} />
            </span>
          </div>
        </div>
      ))}
    </div>
  )
}
