import { Skeleton } from '../Skeleton'
import styles from './CarouselSkeleton.module.css'

interface CarouselSkeletonProps {
  count?: number
}

export function CarouselSkeleton({ count = 4 }: CarouselSkeletonProps) {
  return (
    <div aria-hidden="true" className={styles.track}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={styles.card}>
          <div className={styles.thumbnailWrapper}>
            <div className={styles.thumbnail}>
              <Skeleton width="100%" height="100%" borderRadius="var(--border-radius-lg)" />
            </div>
          </div>
          <div className={styles.info}>
            <Skeleton width="100%" height={14} />
            <Skeleton width="75%" height={14} />
            <Skeleton width="50%" height={12} />
          </div>
        </div>
      ))}
    </div>
  )
}
