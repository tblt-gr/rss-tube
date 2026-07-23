import { Skeleton } from '@/components/skeleton/Skeleton'
import styles from '@/features/settings/categories/CategoriesTab.module.css'

interface CategoriesListSkeletonProps {
  count?: number
  avatarCount?: number
}

export function CategoriesListSkeleton({
  count = 6,
  avatarCount = 4,
}: CategoriesListSkeletonProps) {
  return (
    <ul aria-hidden="true" className={styles.list}>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className={styles.row} data-testid="categories-list-skeleton-row">
          <span className={styles.dragHandle}>
            <Skeleton width={24} height={24} />
          </span>
          <span className={styles.name}>
            <Skeleton width={140} height={16} />
          </span>
          <span className={styles.channelAvatars} data-testid="categories-list-skeleton-avatars">
            {Array.from({ length: avatarCount }, (_, j) => (
              <span key={j} className={styles.channelAvatar}>
                <Skeleton width="100%" height="100%" borderRadius="var(--border-radius-round)" />
              </span>
            ))}
          </span>
          <span className={styles.actions}>
            <Skeleton width={40} height={40} borderRadius="var(--border-radius-round)" />
          </span>
        </li>
      ))}
    </ul>
  )
}
