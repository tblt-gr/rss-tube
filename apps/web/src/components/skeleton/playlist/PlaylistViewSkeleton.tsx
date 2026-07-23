import { Skeleton } from '@/components/skeleton/Skeleton'
import styles from './PlaylistViewSkeleton.module.css'
import { DEFAULT_PAGE_LIMIT } from '@shared/constants'

interface PlaylistViewSkeletonProps {
  videoCount?: number
  withSidePanel?: boolean
  isProtected?: boolean
  withPositionColumn?: boolean
}

export function PlaylistViewSkeleton({
  videoCount = DEFAULT_PAGE_LIMIT,
  withSidePanel = true,
  isProtected = false,
  withPositionColumn = withSidePanel,
}: PlaylistViewSkeletonProps) {
  return (
    <div aria-hidden="true" className={styles.layout}>
      {withSidePanel && (
        <div className={styles.sidePanel} data-testid="playlist-skeleton-side-panel">
          <div className={styles.sidePanelContent}>
            <div data-testid="playlist-skeleton-thumbnail">
              <Skeleton
                width="100%"
                height="auto"
                borderRadius="var(--border-radius-lg)"
                className={styles.sideThumbnail}
              />
            </div>
            <div className={styles.title}>
              <Skeleton width="70%" height={36} />
            </div>
            <div className={styles.meta}>
              <Skeleton width="40%" height={18} />
            </div>
            {isProtected ? (
              <>
                <div className={styles.optionsActionRow} data-testid="playlist-skeleton-actions">
                  <Skeleton width={40} height={40} className={styles.sideActionIcon} />
                </div>
                <div className={styles.playbackActionRow}>
                  <Skeleton width="100%" height={36} className={styles.sideActionButton} />
                  <Skeleton width="100%" height={36} className={styles.sideActionButton} />
                </div>
              </>
            ) : (
              <div className={styles.playlistActionsRow} data-testid="playlist-skeleton-actions">
                <Skeleton width="100%" height={36} className={styles.sideActionButton} />
                <Skeleton width={40} height={40} className={styles.sideActionIcon} />
                <Skeleton width={40} height={40} className={styles.sideActionIcon} />
                <Skeleton width={40} height={40} className={styles.sideActionIcon} />
              </div>
            )}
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
          <div
            key={i}
            className={`${styles.videoItem}${withPositionColumn ? ` ${styles.withPosition}` : ''}`}
            data-testid="playlist-skeleton-video-item"
          >
            {withPositionColumn && <Skeleton width={14} height={21} className={styles.position} />}
            <div data-testid="playlist-skeleton-video-thumbnail">
              <Skeleton
                width="100%"
                height="auto"
                borderRadius="var(--border-radius-md)"
                className={styles.videoThumbnail}
              />
            </div>
            <div className={styles.videoInfo}>
              <Skeleton width="80%" height={22} />
              <Skeleton width="50%" height={21} />
              <Skeleton width="35%" height={21} />
            </div>
            <span className={styles.menuSpacer} />
          </div>
        ))}
      </div>
    </div>
  )
}
