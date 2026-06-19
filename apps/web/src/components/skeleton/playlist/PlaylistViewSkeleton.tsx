import { Skeleton } from '@/components/skeleton/Skeleton'
import styles from './PlaylistViewSkeleton.module.css'
import { DEFAULT_PAGE_LIMIT } from '@shared/constants'

interface PlaylistViewSkeletonProps {
  videoCount?: number
  withSidePanel?: boolean
}

export function PlaylistViewSkeleton({
  videoCount = DEFAULT_PAGE_LIMIT,
  withSidePanel = true,
}: PlaylistViewSkeletonProps) {
  return (
    <div aria-hidden="true" className={styles.layout}>
      {withSidePanel && (
        <div className={styles.sidePanel} data-testid="playlist-skeleton-side-panel">
          <div data-testid="playlist-skeleton-thumbnail" className={styles.thumbnail}>
            <Skeleton width="100%" height={178} borderRadius="var(--border-radius-xl)" />
          </div>
          <div className={styles.sideMeta}>
            <Skeleton width="70%" height={24} />
            <Skeleton width="40%" height={12} />
          </div>
        </div>
      )}

      <div className={styles.content}>
        {withSidePanel && (
          <div className={styles.sortBar}>
            <div data-testid="playlist-skeleton-sort-button">
              <Skeleton width={72} height={32} className={styles.sortButton} />
            </div>
          </div>
        )}
        {Array.from({ length: videoCount }, (_, i) => (
          <div key={i} className={styles.videoItem} data-testid="playlist-skeleton-video-item">
            <Skeleton width={14} height={14} className={styles.position} />
            <div data-testid="playlist-skeleton-video-thumbnail">
              <Skeleton
                width={200}
                height={113}
                borderRadius="var(--border-radius-md)"
                className={styles.videoThumbnail}
              />
            </div>
            <div className={styles.videoInfo}>
              <Skeleton width="80%" height={14} />
              <Skeleton width="50%" height={12} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
