import { Skeleton } from '@/components/skeleton/Skeleton'
import styles from './GlobalFiltersSkeleton.module.css'

interface GlobalFiltersSkeletonProps {
  count?: number
}

const chipWidths = [90, 130, 70]

export function GlobalFiltersSkeleton({ count = 6 }: GlobalFiltersSkeletonProps) {
  return (
    <ul aria-hidden="true" className={styles.list}>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className={styles.card} data-testid="global-filters-skeleton-card">
          <div className={styles.cardHeader}>
            <Skeleton width={100} height={24} />
            <span className={styles.menuSpacer}>
              <Skeleton width={40} height={40} borderRadius="var(--border-radius-round)" />
            </span>
          </div>
          <div className={styles.expressionList}>
            {chipWidths.slice(0, (i % 3) + 1).map((width, j) => (
              <Skeleton
                key={j}
                width={width}
                height="var(--item-size-sm)"
                borderRadius="var(--border-radius-md)"
              />
            ))}
          </div>
        </li>
      ))}
    </ul>
  )
}
