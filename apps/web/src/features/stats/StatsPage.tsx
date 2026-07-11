import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useStats } from '@/api/stats'
import { EmptyState } from '@/components/ui/empty-state/EmptyState'
import { StatsPageSkeleton } from '@/components/skeleton/stats/StatsPageSkeleton'
import type { StatsPeriod, TopVideoItem } from '@shared/schemas/stats.schema'
import type { Video } from '@shared/schemas/video.schema'
import { PLAYER_STATE, usePlayerStore } from '@/stores/player-store'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check'
import { SubscribeConfirmDialog } from '@/features/player/subscribe-confirm-dialog/SubscribeConfirmDialog'
import { StatsSummaryCards } from '@/features/stats/StatsSummaryCards'
import { StatsRankingSection } from '@/features/stats/StatsRankingSection'
import { StatsCategoryDistribution } from '@/features/stats/StatsCategoryDistribution'
import { Chip } from '@/components/ui/chip/Chip'
import { PageContainer } from '@/components/layout/page-container/PageContainer'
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

  const play = usePlayerStore((s) => s.play)
  const setPlayerState = usePlayerStore((s) => s.setPlayerState)
  const { navigateToChannel, pendingChannel, clearPendingChannel } =
    useChannelNavigateWithSubscribeCheck()

  const handlePlayVideo = useCallback(
    (item: TopVideoItem) => {
      const video: Video = {
        id: item.videoId,
        youtubeId: item.youtubeId,
        title: item.title,
        channelId: item.channelId,
        channelName: item.channelName,
        channelYoutubeUrl: item.channelYoutubeId
          ? `https://www.youtube.com/channel/${item.channelYoutubeId}`
          : null,
        channelYoutubeId: item.channelYoutubeId,
        channelAvatarUrl: item.channelAvatarUrl,
        description: item.description,
        thumbnailUrl: item.thumbnailUrl,
        publishedAt: item.publishedAt,
        duration: item.duration,
        viewCount: item.viewCount,
        isHidden: false,
        isShort: false,
        isLive: false,
        watchedAt: item.watchedAt,
        savedPosition: item.savedPosition,
        createdAt: item.createdAt,
        isLiked: item.isLiked,
      }
      play(video)
      setPlayerState(PLAYER_STATE.FULLSCREEN)
    },
    [play, setPlayerState],
  )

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
    <>
      <PageContainer sidebarOpen={sidebarOpen} variant="fill" mobileFlushTop>
        <div className={styles.header}>
          <h1 className={styles.title}>{t('statsPage.title')}</h1>
        </div>

        <div className={styles.periodSelector} role="group" aria-label={t('statsPage.title')}>
          {periods.map((p) => (
            <Chip key={p.value} active={period === p.value} onClick={() => setPeriod(p.value)}>
              {p.label}
            </Chip>
          ))}
        </div>

        {(isLoading || (error && !data)) && <StatsPageSkeleton />}

        {!isLoading && !error && isEmpty && (
          <EmptyState
            icon="bar-chart"
            title={t('statsPage.emptyTitle')}
            description={t('statsPage.emptyDescription')}
          />
        )}

        {!isLoading && data && !isEmpty && (
          <div className={styles.sections}>
            <StatsSummaryCards summary={data.summary} />
            <div className={styles.rankings}>
              <StatsRankingSection
                title={t('statsPage.topVideos')}
                items={data.topVideos}
                type="videos"
                metric={videoMetric}
                onMetricChange={setVideoMetric}
                onPlayVideo={handlePlayVideo}
                onNavigateToChannel={navigateToChannel}
              />
              <StatsRankingSection
                title={t('statsPage.topChannels')}
                items={data.topChannels}
                type="channels"
                metric={channelMetric}
                onMetricChange={setChannelMetric}
                onNavigateToChannel={navigateToChannel}
              />
            </div>
            {data.categoryDistribution.length > 0 && (
              <StatsCategoryDistribution items={data.categoryDistribution} metric={videoMetric} />
            )}
          </div>
        )}
      </PageContainer>

      {pendingChannel && (
        <SubscribeConfirmDialog
          channelName={pendingChannel.name}
          channelYoutubeId={pendingChannel.youtubeId}
          onClose={clearPendingChannel}
        />
      )}
    </>
  )
}
