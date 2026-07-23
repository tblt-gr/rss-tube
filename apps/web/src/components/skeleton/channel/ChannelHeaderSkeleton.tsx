import { Skeleton } from '@/components/skeleton/Skeleton'
import { useMediaQuery } from '@/hooks/use-media-query'
import { BREAKPOINT_QUERY } from '@/lib/breakpoints'
import styles from './ChannelHeaderSkeleton.module.css'

export function ChannelHeaderSkeleton() {
  const isMobile = useMediaQuery(BREAKPOINT_QUERY.sm)

  return (
    <div className={styles.header} aria-hidden="true">
      <div className={styles.avatarSkeleton} data-testid="channel-header-skeleton-avatar">
        <Skeleton width="100%" height="100%" borderRadius="var(--border-radius-round)" />
      </div>
      <div className={styles.headerTextSkeleton}>
        <div className={styles.channelNameSkeleton} data-testid="channel-header-skeleton-title">
          <span className={styles.channelNameBarSkeleton}>
            <Skeleton width="100%" height="100%" />
          </span>
          {!isMobile && (
            <Skeleton
              width="var(--item-size-md)"
              height="var(--item-size-md)"
              borderRadius="var(--border-radius-round)"
            />
          )}
        </div>
        <div data-testid="channel-header-skeleton-count">
          <Skeleton width={90} height={21} />
        </div>
      </div>
      <div className={styles.headerActions}>
        {!isMobile && (
          <div className={styles.actionSkeleton} data-testid="channel-header-skeleton-action">
            <Skeleton width="100%" height="100%" borderRadius="var(--border-radius-round)" />
          </div>
        )}
        <div className={styles.actionSkeleton} data-testid="channel-header-skeleton-action">
          <Skeleton width="100%" height="100%" borderRadius="var(--border-radius-round)" />
        </div>
      </div>
    </div>
  )
}
