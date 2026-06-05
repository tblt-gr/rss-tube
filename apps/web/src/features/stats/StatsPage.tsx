import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useStats } from '@/api/stats.js'
import { EmptyState } from '@/components/ui/empty-state/EmptyState'
import { PlaylistViewSkeleton } from '@/components/skeleton/playlist/PlaylistViewSkeleton.js'
import type { StatsPeriod } from '@shared/schemas/stats.schema'
import { StatsSummaryCards } from './StatsSummaryCards.js'
import { StatsRankingSection } from './StatsRankingSection.js'
import { StatsCategoryDistribution } from './StatsCategoryDistribution.js'
import styles from './StatsPage.module.css'

type Metric = 'watchTime' | 'views'

interface StatsPageProps {
  sidebarOpen?: boolean
}

export function StatsPage({ sidebarOpen = true }: StatsPageProps) {
  const { t } = useTranslation()
  const [period, setPeriod] = useState<StatsPeriod>('7d')
  const [videoMetric, setVideoMetric] = useState<Metric>('watchTime')
  const [channelMetric, setChannelMetric] = useState<Metric>('watchTime')

  const { data, isLoading, error } = useStats(period)

  const periods = useMemo<{ value: StatsPeriod; label: string }[]>(
    () => [
      { value: '7d', label: t('statsPage.period7d') },
      { value: '30d', label: t('statsPage.period30d') },
      { value: 'year', label: t('statsPage.periodYear') },
      { value: 'all', label: t('statsPage.periodAll') },
    ],
    [t],
  )

  const isEmpty =
    data !== undefined &&
    data.topVideos.length === 0 &&
    data.topChannels.length === 0 &&
    data.categoryDistribution.length === 0 &&
    data.summary.totalVideosWatched === 0 &&
    data.summary.totalWatchTimeSeconds === 0

  return (
    <div className={sidebarOpen ? styles.container : styles.containerNoMenu}>
      <div className={styles.header}>
        <h1 className={styles.title}>{t('statsPage.title')}</h1>
      </div>

      <div
        className={styles.periodSelector}
        role="group"
        aria-label={t('statsPage.title')}
      >
        {periods.map((p) => (
          <button
            key={p.value}
            type="button"
            className={`${styles.periodChip}${period === p.value ? ` ${styles.periodChipActive}` : ''}`}
            onClick={() => setPeriod(p.value)}
            aria-pressed={period === p.value}
          >
            {p.label}
          </button>
        ))}
      </div>

      {isLoading && <PlaylistViewSkeleton withSidePanel={false} />}

      {error && !isLoading && (
        <EmptyState icon="history" title={t('common.error')} />
      )}

      {!isLoading && !error && isEmpty && (
        <EmptyState
          icon="bar-chart"
          title={t('statsPage.emptyTitle')}
          description={t('statsPage.emptyDescription')}
        />
      )}

      {!isLoading && !error && data && !isEmpty && (
        <div className={styles.sections}>
          <StatsSummaryCards summary={data.summary} />
          <div className={styles.rankings}>
            <StatsRankingSection
              title={t('statsPage.topVideos')}
              items={data.topVideos}
              type="videos"
              metric={videoMetric}
              onMetricChange={setVideoMetric}
            />
            <StatsRankingSection
              title={t('statsPage.topChannels')}
              items={data.topChannels}
              type="channels"
              metric={channelMetric}
              onMetricChange={setChannelMetric}
            />
          </div>
          {data.categoryDistribution.length > 0 && (
            <StatsCategoryDistribution
              items={data.categoryDistribution}
              metric={videoMetric}
            />
          )}
        </div>
      )}
    </div>
  )
}
