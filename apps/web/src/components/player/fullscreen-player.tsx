import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { Icon } from '@/components/Icon'
import { YouTubeEmbed } from './youtube-embed'
import styles from './fullscreen-player.module.css'

interface FullscreenPlayerProps {
  video: Video
  onClose: () => void
  onMinimize: () => void
  onEnd: () => void
}

export function FullscreenPlayer({ video, onClose, onMinimize, onEnd }: FullscreenPlayerProps) {
  const { t } = useTranslation()

  return (
    <div className={styles.container} role="region" aria-label={t('player.regionLabel')}>
      <div className={styles.videoColumn}>
        <div className={styles.videoWrapper}>
          <YouTubeEmbed videoId={video.youtubeId} onEnd={onEnd} />
        </div>
        <div className={styles.videoInfo}>
          <div className={styles.videoTitle}>{video.title}</div>
          <div className={styles.channelRow}>
            <span className={styles.channelName}>{video.channelName}</span>
          </div>
          <div className={styles.actions}>
            <button className={styles.actionButton} onClick={onMinimize} aria-label={t('player.minimize')}>
              <Icon name="minimize" aria-hidden />
              {t('player.minimize')}
            </button>
            <button className={styles.actionButton} onClick={onClose} aria-label={t('player.close')}>
              <Icon name="close" aria-hidden />
              {t('player.close')}
            </button>
          </div>
          {video.description && (
            <div className={styles.description}>{video.description}</div>
          )}
        </div>
      </div>
      <div className={styles.sideColumn}>
        <div className={styles.sideColumnPlaceholder} />
      </div>
    </div>
  )
}
