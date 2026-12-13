import type { Dispatch, SetStateAction } from 'react'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { PlaybackRateMenu } from '@/features/player/playback-rate/PlaybackRateMenu'
import { QueuePanel } from '@/features/player/queue/QueuePanel'
import styles from './Player.module.css'

interface MiniPlayerControlsProps {
  currentVideo: Video
  queueLength: number
  queueSourceName: string | null
  currentPosition: number
  hasMiniQueue: boolean
  showMiniQueue: boolean
  isTransitioning: boolean
  onWatchLater: (video: Video) => void
  onSaveToPlaylist: (video: Video) => void
  setShowMiniQueue: Dispatch<SetStateAction<boolean>>
  setIsTransitioning: Dispatch<SetStateAction<boolean>>
}

export function MiniPlayerControls({
  currentVideo,
  queueLength,
  queueSourceName,
  currentPosition,
  hasMiniQueue,
  showMiniQueue,
  isTransitioning,
  onWatchLater,
  onSaveToPlaylist,
  setShowMiniQueue,
  setIsTransitioning,
}: MiniPlayerControlsProps) {
  const { t } = useTranslation()

  return (
    <div
      className={styles.miniControls}
      data-mini-queue-open={showMiniQueue ? 'true' : undefined}
      data-mini-queue-transition={isTransitioning ? 'true' : undefined}
      onTransitionEnd={(event) => {
        if (event.propertyName === 'height') setIsTransitioning(false)
      }}
    >
      <div className={styles.miniControlsHeader}>
        <div className={styles.miniInfo}>
          <div className={styles.miniTitle} title={currentVideo.title}>
            {currentVideo.title}
          </div>
          {queueLength > 1 && (
            <div className={styles.queueInfo}>
              {queueSourceName || t('player.queue')}
              {' · '}
              {t('player.queuePosition', { current: currentPosition + 1, total: queueLength })}
            </div>
          )}
        </div>
        <PlaybackRateMenu placement="top-end" />
        {hasMiniQueue && (
          <IconButton
            variant="primary"
            onClick={() => {
              setIsTransitioning(true)
              setShowMiniQueue((isOpen) => !isOpen)
            }}
            label={showMiniQueue ? t('player.hideQueue') : t('player.showQueue')}
            aria-expanded={showMiniQueue}
            icon={showMiniQueue ? 'chevron-down' : 'chevron-up'}
          />
        )}
      </div>

      {hasMiniQueue && showMiniQueue && (
        <div className={styles.miniQueuePanel}>
          <QueuePanel onWatchLater={onWatchLater} onSaveToPlaylist={onSaveToPlaylist} bodyOnly />
        </div>
      )}
    </div>
  )
}
