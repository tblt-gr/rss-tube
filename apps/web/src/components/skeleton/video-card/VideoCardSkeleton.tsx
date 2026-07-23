import { Skeleton } from '@/components/skeleton/Skeleton'
import styles from './VideoCardSkeleton.module.css'

interface VideoCardSkeletonProps {
  showChannelName?: boolean
  thumbnailTestId?: string
  avatarTestId?: string
  textTestId?: string
}

export function VideoCardSkeleton({
  showChannelName = true,
  thumbnailTestId,
  avatarTestId,
  textTestId,
}: VideoCardSkeletonProps) {
  return (
    <>
      <div className={styles.thumbnailWrapper}>
        <div data-testid={thumbnailTestId} className={styles.thumbnail}>
          <Skeleton width="100%" height="100%" borderRadius="var(--border-radius-lg)" />
        </div>
      </div>
      <div
        className={`${styles.titleRow}${!showChannelName ? ` ${styles.titleRowNoAvatar}` : ''}`}
      >
        {showChannelName && (
          <span className={styles.avatar} data-testid={avatarTestId}>
            <Skeleton width="100%" height="100%" borderRadius="var(--border-radius-round)" />
          </span>
        )}
        <div className={styles.info}>
          <span data-testid={textTestId}>
            <Skeleton width="100%" height={22} />
          </span>
          <span data-testid={textTestId}>
            <Skeleton width="75%" height={22} />
          </span>
          {showChannelName && (
            <span data-testid={textTestId}>
              <Skeleton width="55%" height={21} />
            </span>
          )}
          <span data-testid={textTestId}>
            <Skeleton width="50%" height={21} />
          </span>
        </div>
        <span className={styles.menuSpacer} />
      </div>
    </>
  )
}
