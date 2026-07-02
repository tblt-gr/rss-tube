import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { ChannelAvatar } from '@/components/ui/channel-avatar/ChannelAvatar'
import { ChannelNameLink } from '@/components/ui/channel-name-link/ChannelNameLink'
import { formatWatchTime } from '@/lib/format-duration'
import type { TopChannelItem, TopVideoItem } from '@shared/schemas/stats.schema'
import styles from './StatsRankingSection.module.css'

type Metric = 'watchTime' | 'views'

interface StatsRankingSectionProps {
  title: string
  items: TopVideoItem[] | TopChannelItem[]
  type: 'videos' | 'channels'
  metric: Metric
  onMetricChange: (m: Metric) => void
  onPlayVideo?: (item: TopVideoItem) => void
  onNavigateToChannel?: (youtubeId: string, name: string) => void
}

function isVideoItem(
  _item: TopVideoItem | TopChannelItem,
  type: 'videos' | 'channels',
): _item is TopVideoItem {
  return type === 'videos'
}

export function StatsRankingSection({
  title,
  items,
  type,
  metric,
  onMetricChange,
  onPlayVideo,
  onNavigateToChannel,
}: StatsRankingSectionProps) {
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
    <section className={styles.section} aria-label={title}>
      <div className={styles.header}>
        <h2 className={styles.title}>{title}</h2>
        <div
          className={styles.metricToggle}
          role="group"
          aria-label={t('statsPage.metricGroupLabel')}
        >
          <button
            type="button"
            className={`${styles.metricButton}${metric === 'watchTime' ? ` ${styles.metricButtonActive}` : ''}`}
            aria-pressed={metric === 'watchTime'}
            onClick={() => onMetricChange('watchTime')}
          >
            {t('statsPage.metricWatchTime')}
          </button>
          <button
            type="button"
            className={`${styles.metricButton}${metric === 'views' ? ` ${styles.metricButtonActive}` : ''}`}
            aria-pressed={metric === 'views'}
            onClick={() => onMetricChange('views')}
          >
            {t('statsPage.metricViews')}
          </button>
        </div>
      </div>
      <ol className={styles.list}>
        {sorted.map((item, index) => {
          const value = metric === 'watchTime' ? item.watchTimeSeconds : item.viewsCount
          const barWidth = maxValue === 0 ? 0 : (value / maxValue) * 100

          if (isVideoItem(item, type)) {
            return (
              <li key={item.videoId} className={styles.item}>
                <span className={styles.rank}>{index + 1}</span>
                <button
                  type="button"
                  className={styles.thumbnailButton}
                  onClick={() => onPlayVideo?.(item)}
                  aria-label={item.title}
                >
                  <img
                    src={item.thumbnailUrl}
                    alt=""
                    className={styles.thumbnail}
                    loading="lazy"
                  />
                </button>
                <div className={styles.info}>
                  <button type="button" className={styles.name} onClick={() => onPlayVideo?.(item)}>
                    {item.title}
                  </button>
                  <ChannelNameLink
                    channelName={item.channelName}
                    channelYoutubeId={item.channelYoutubeId}
                    channelYoutubeUrl={null}
                    onNavigate={(youtubeId, name) => onNavigateToChannel?.(youtubeId, name)}
                  />
                  <div className={styles.barTrack} aria-hidden="true">
                    <div className={styles.barFill} style={{ width: `${barWidth}%` }} />
                  </div>
                </div>
                <span className={styles.valueLabel}>
                  {metric === 'watchTime' ? formatWatchTime(value) : value}
                </span>
              </li>
            )
          }

          const channelItem = item as TopChannelItem
          return (
            <li key={channelItem.channelName} className={styles.item}>
              <span className={styles.rank}>{index + 1}</span>
              {channelItem.channelYoutubeId ? (
                <button
                  type="button"
                  className={styles.channelAvatarLink}
                  aria-label={channelItem.channelName}
                  onClick={() =>
                    onNavigateToChannel?.(channelItem.channelYoutubeId!, channelItem.channelName)
                  }
                >
                  <ChannelAvatar
                    name={channelItem.channelName}
                    avatarUrl={channelItem.avatarUrl}
                    className={styles.channelAvatar}
                  />
                </button>
              ) : (
                <ChannelAvatar
                  name={channelItem.channelName}
                  avatarUrl={channelItem.avatarUrl}
                  className={styles.channelAvatar}
                />
              )}
              <div className={styles.info}>
                {channelItem.channelYoutubeId ? (
                  <button
                    type="button"
                    className={styles.name}
                    onClick={() =>
                      onNavigateToChannel?.(channelItem.channelYoutubeId!, channelItem.channelName)
                    }
                  >
                    {channelItem.channelName}
                  </button>
                ) : (
                  <span className={styles.name}>{channelItem.channelName}</span>
                )}
                <div className={styles.barTrack} aria-hidden="true">
                  <div className={styles.barFill} style={{ width: `${barWidth}%` }} />
                </div>
              </div>
              <span className={styles.valueLabel}>
                {metric === 'watchTime' ? formatWatchTime(value) : value}
              </span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
