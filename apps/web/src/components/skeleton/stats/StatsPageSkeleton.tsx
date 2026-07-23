import { Skeleton } from '@/components/skeleton/Skeleton'
import styles from './StatsPageSkeleton.module.css'

const RANKING_ITEMS = 5
const CATEGORY_ITEMS = 4

function RankingSection({ type }: { type: 'videos' | 'channels' }) {
  return (
    <div className={styles.rankingSection} data-testid="stats-skeleton-ranking-section">
      <div className={styles.rankingHeader}>
        <Skeleton width={120} height={30} />
        <div className={styles.metricButtons}>
          <Skeleton width={72} height={29} borderRadius="var(--border-radius-sm)" />
          <Skeleton width={60} height={29} borderRadius="var(--border-radius-sm)" />
        </div>
      </div>
      <div className={styles.rankingList}>
        {Array.from({ length: RANKING_ITEMS }, (_, i) => (
          <div key={i} className={styles.rankingItem} data-testid="stats-skeleton-ranking-item">
            <Skeleton width={14} height={21} />
            {type === 'videos' ? (
              <span className={styles.itemThumbnail} data-testid="stats-skeleton-item-thumbnail">
                <Skeleton width="100%" height="100%" borderRadius="var(--border-radius-sm)" />
              </span>
            ) : (
              <span className={styles.itemAvatar} data-testid="stats-skeleton-item-avatar">
                <Skeleton width="100%" height="100%" borderRadius="var(--border-radius-round)" />
              </span>
            )}
            <div className={styles.itemInfo}>
              <Skeleton width="75%" height={24} />
              <Skeleton width="45%" height={21} />
              <div className={styles.barTrack} />
            </div>
            <Skeleton width={52} height={18} />
          </div>
        ))}
      </div>
    </div>
  )
}

export function StatsPageSkeleton() {
  return (
    <div aria-hidden="true" className={styles.sections}>
      <div className={styles.summaryGrid}>
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className={styles.summaryCard} data-testid="stats-skeleton-summary-card">
            <Skeleton width="60%" height={30} />
            <Skeleton width="80%" height={21} />
          </div>
        ))}
      </div>

      <div className={styles.rankings}>
        <RankingSection type="videos" />
        <RankingSection type="channels" />
      </div>

      <div className={styles.categorySection}>
        <Skeleton width={160} height={27} />
        <div className={styles.categoryList}>
          {Array.from({ length: CATEGORY_ITEMS }, (_, i) => (
            <div key={i} className={styles.categoryItem} data-testid="stats-skeleton-category-item">
              <Skeleton width={140} height={24} />
              <div className={styles.barTrack} />
              <Skeleton width={52} height={21} />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
