import { useTranslation } from 'react-i18next'
import { formatWatchTime } from '@/lib/format-duration'
import { Card } from '@/components/ui/card/Card'
import type { StatsSummary } from '@shared/schemas/stats.schema'
import styles from './StatsSummaryCards.module.css'

interface StatsSummaryCardsProps {
  summary: StatsSummary
}

export function StatsSummaryCards({ summary }: StatsSummaryCardsProps) {
  const { t } = useTranslation()

  return (
    <div className={styles.grid}>
      <Card as="div" border={false} fill="var(--bg-secondary)" className={styles.card}>
        <span className={styles.value}>{formatWatchTime(summary.totalWatchTimeSeconds)}</span>
        <span className={styles.label}>{t('statsPage.totalWatchTime')}</span>
      </Card>
      <Card as="div" border={false} fill="var(--bg-secondary)" className={styles.card}>
        <span className={styles.value}>{summary.totalVideosWatched}</span>
        <span className={styles.label}>{t('statsPage.videosWatched')}</span>
      </Card>
      <Card as="div" border={false} fill="var(--bg-secondary)" className={styles.card}>
        <span className={styles.value}>{summary.totalChannelsWatched}</span>
        <span className={styles.label}>{t('statsPage.channelsWatched')}</span>
      </Card>
      <Card as="div" border={false} fill="var(--bg-secondary)" className={styles.card}>
        <span className={styles.value}>{formatWatchTime(summary.longestSessionSeconds)}</span>
        <span className={styles.label}>{t('statsPage.longestSession')}</span>
      </Card>
    </div>
  )
}
