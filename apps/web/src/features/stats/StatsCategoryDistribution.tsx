import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { formatWatchTime } from '@/lib/format-duration'
import { generateSlug } from '@shared/slug'
import type { CategoryDistributionItem } from '@shared/schemas/stats.schema'
import styles from './StatsCategoryDistribution.module.css'

interface StatsCategoryDistributionProps {
  items: CategoryDistributionItem[]
  metric: 'watchTime' | 'views'
}

export function StatsCategoryDistribution({ items, metric }: StatsCategoryDistributionProps) {
  const { t } = useTranslation()

  const sorted = useMemo(() => {
    return [...items].sort((a, b) => {
      const aVal = metric === 'watchTime' ? a.watchTimeSeconds : a.viewsCount
      const bVal = metric === 'watchTime' ? b.watchTimeSeconds : b.viewsCount
      return bVal - aVal
    })
  }, [items, metric])

  const maxValue = useMemo(() => {
    if (sorted.length === 0) return 0
    return Math.max(
      ...sorted.map((item) => (metric === 'watchTime' ? item.watchTimeSeconds : item.viewsCount)),
    )
  }, [sorted, metric])

  return (
    <section className={styles.section} aria-label={t('statsPage.categoryDistribution')}>
      <h2 className={styles.title}>{t('statsPage.categoryDistribution')}</h2>
      <ul className={styles.list}>
        {sorted.map((item) => {
          const value = metric === 'watchTime' ? item.watchTimeSeconds : item.viewsCount
          const barWidth = maxValue === 0 ? 0 : (value / maxValue) * 100
          const displayName = item.categoryName ?? t('statsPage.uncategorized')

          return (
            <li key={item.categoryName ?? 'uncategorized'} className={styles.item}>
              {item.categoryName != null ? (
                <Link
                  to={`/subscriptions/${generateSlug(item.categoryName)}`}
                  className={styles.name}
                >
                  {displayName}
                </Link>
              ) : (
                <span className={styles.name}>{displayName}</span>
              )}
              <div className={styles.barTrack} aria-hidden="true">
                <div className={styles.barFill} style={{ width: `${barWidth}%` }} />
              </div>
              <span className={styles.valueLabel}>
                {metric === 'watchTime' ? formatWatchTime(value) : value}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
