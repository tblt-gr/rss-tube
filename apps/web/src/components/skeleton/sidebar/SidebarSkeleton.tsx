import { Skeleton } from '@/components/skeleton/Skeleton'
import styles from './SidebarSkeleton.module.css'

interface SidebarSkeletonProps {
  count?: number
}

export function SidebarSkeleton({ count = 4 }: SidebarSkeletonProps) {
  return (
    <div aria-hidden="true" className={styles.list}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={styles.row} data-testid="sidebar-skeleton-row">
          <span className={styles.icon} data-testid="sidebar-skeleton-icon">
            <Skeleton
              width="var(--avatar-size-xs)"
              height="var(--avatar-size-xs)"
              borderRadius="var(--border-radius-round)"
            />
          </span>
          <span data-testid="sidebar-skeleton-text">
            <Skeleton width={120} height={14} />
          </span>
        </div>
      ))}
    </div>
  )
}
