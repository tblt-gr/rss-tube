import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import type { Video } from '@shared/schemas/video.schema'
import { usePlayerStore } from '@/stores/playerStore'
import { useToastStore } from '@/stores/toast.store'
import { Icon } from '@/components/Icon'
import { CollapsibleSection } from './CollapsibleSection'
import styles from './QueuePanel.module.css'

interface QueuePanelProps {
  onWatchLater: (video: Video) => void
  onSaveToPlaylist: (video: Video) => void
}

export function QueuePanel({ onWatchLater: _onWatchLater, onSaveToPlaylist: _onSaveToPlaylist }: QueuePanelProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)

  const { queue, currentPosition, play, removeFromQueue, clearQueue } = usePlayerStore(
    useShallow((s) => ({
      queue: s.queue,
      currentPosition: s.currentPosition,
      play: s.play,
      removeFromQueue: s.removeFromQueue,
      clearQueue: s.clearQueue,
    })),
  )

  const remainingCount = Math.max(0, queue.length - currentPosition - 1)

  if (queue.length <= 1) return null

  return (
    <CollapsibleSection title={t('player.queue')}>
      <div className={styles.header}>
        <span className={styles.subtitle}>
          {t('player.queueRemaining', { count: remainingCount })}
        </span>
        {queue.length > 0 && (
          <button
            className={styles.clearButton}
            aria-label={t('player.clearQueue')}
            onClick={clearQueue}
          >
            {t('player.clearQueue')}
          </button>
        )}
      </div>

      {queue.length === 0 ? (
        <p className={styles.empty}>{t('player.queueEmpty')}</p>
      ) : (
        <ul role="list" className={styles.list}>
          {queue.map((video, index) => {
            const isActive = index === currentPosition
            return (
              <li
                key={video.id}
                className={`${styles.item}${isActive ? ` ${styles.itemActive}` : ''}`}
                aria-current={isActive ? 'true' : undefined}
              >
                <span className={styles.position} aria-hidden="true">
                  {index + 1}
                </span>

                {video.thumbnailUrl ? (
                  <img
                    className={styles.thumbnail}
                    src={video.thumbnailUrl}
                    alt={video.title}
                    loading="lazy"
                  />
                ) : (
                  <div className={styles.thumbnailPlaceholder} aria-hidden="true" />
                )}

                <button
                  className={styles.playButton}
                  onClick={() => play(video)}
                  aria-label={video.title}
                >
                  <span className={styles.videoTitle}>{video.title}</span>
                  <span className={styles.channelName}>{video.channelName}</span>
                </button>

                <button
                  className={styles.removeButton}
                  aria-label={t('player.removeFromQueue')}
                  onClick={() => {
                    removeFromQueue(video.id)
                    push(t('toast.removedFromQueue'))
                  }}
                >
                  <Icon name="close" aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </CollapsibleSection>
  )
}
