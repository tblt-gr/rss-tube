import { Skeleton } from '../Skeleton'
import styles from './PlaylistsMosaicViewSkeleton.module.css'

interface PlaylistsMosaicViewSkeletonProps {
  count?: number
}

export function PlaylistsMosaicViewSkeleton({ count = 8 }: PlaylistsMosaicViewSkeletonProps) {
  return (
    <div aria-hidden="true">
      <div className={styles.header} data-testid="playlist-mosaic-skeleton-header">
        <Skeleton width={200} height={28} borderRadius="var(--border-radius-sm)" />
        <Skeleton width={80} height={32} borderRadius="var(--border-radius-md)" />
      </div>
      <div className={styles.grid}>
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className={styles.card} data-testid="playlist-mosaic-skeleton-card">
            <div className={styles.stackWrapper}>
              <div className={styles.stackLayer} />
              <div className={styles.stackLayer} />
              <div className={styles.thumbnailWrapper}>
                <div
                  data-testid="playlist-mosaic-skeleton-thumbnail"
                  className={styles.thumbnail}
                >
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
