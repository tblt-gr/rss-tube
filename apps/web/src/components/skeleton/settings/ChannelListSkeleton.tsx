import { Skeleton } from '@/components/skeleton/Skeleton'
import styles from '@/features/settings/channels/ChannelsTab.module.css'

interface ChannelListSkeletonProps {
  count?: number
}

export function ChannelListSkeleton({ count = 8 }: ChannelListSkeletonProps) {
  return (
    <ul aria-hidden="true" className={styles.list}>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className={styles.row} data-testid="channel-list-skeleton-row">
          <span className={styles.avatar} data-testid="channel-list-skeleton-avatar">
            <Skeleton width="100%" height="100%" borderRadius="var(--border-radius-round)" />
          </span>
          <span className={styles.name}>
            <Skeleton width={140} height={16} />
          </span>
          <span className={styles.filterPreview}>
            <Skeleton width={160} height={24} borderRadius="var(--border-radius-md)" />
          </span>
          <span className={styles.actions}>
            <Skeleton width={40} height={40} borderRadius="var(--border-radius-round)" />
          </span>
        </li>
      ))}
    </ul>
  )
}
