import { Skeleton } from '@/components/skeleton/Skeleton'
import styles from './PlaylistsMosaicViewSkeleton.module.css'
import { DEFAULT_FEED_COLUMNS } from '@shared/constants'
import { getResponsiveFeedColumnVars } from '@/lib/responsive-feed-columns'

interface PlaylistsMosaicViewSkeletonProps {
  count?: number
  columnCount?: number
}

export function PlaylistsMosaicViewSkeleton({
  count = 10,
  columnCount = DEFAULT_FEED_COLUMNS,
}: PlaylistsMosaicViewSkeletonProps) {
  return (
    <div aria-hidden="true">
      <div className={styles.grid} style={getResponsiveFeedColumnVars(columnCount)}>
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className={styles.card} data-testid="playlist-mosaic-skeleton-card">
            <div className={styles.stackWrapper}>
              <div className={styles.stackLayer} />
              <div className={styles.stackLayer} />
              <div className={styles.thumbnailWrapper}>
                <div data-testid="playlist-mosaic-skeleton-thumbnail" className={styles.thumbnail}>
                  <Skeleton width="100%" height="100%" borderRadius="var(--border-radius-lg)" />
                </div>
              </div>
            </div>
            <div className={styles.info}>
              <Skeleton width="80%" height={14} />
              <Skeleton width="50%" height={12} />
              <Skeleton width="40%" height={12} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
