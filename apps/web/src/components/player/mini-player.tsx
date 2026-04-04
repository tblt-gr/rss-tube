import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { Icon } from '@/components/Icon'
import { YouTubeEmbed } from './youtube-embed'
import styles from './mini-player.module.css'

interface MiniPlayerProps {
  video: Video
  queueSize: number
  queuePosition: number
  onClose: () => void
  onFullscreen: () => void
  onEnd: () => void
}

export function MiniPlayer({
  video,
  queueSize,
  queuePosition,
  onClose,
  onFullscreen,
  onEnd,
}: MiniPlayerProps) {
  const { t } = useTranslation()

  return (
    <div className={styles.container} role="region" aria-label={t('player.regionLabel')}>
      <div className={styles.videoWrapper}>
        <YouTubeEmbed videoId={video.youtubeId} onEnd={onEnd} />
      </div>
      <div className={styles.controls}>
        <div className={styles.title}>{video.title}</div>
        {queueSize > 1 && (
          <span className={styles.queueInfo}>
            {t('player.queuePosition', { current: queuePosition + 1, total: queueSize })}
          </span>
        )}
        <button
          className={styles.controlButton}
          onClick={onFullscreen}
          aria-label={t('player.fullscreen')}
        >
          <Icon name="fullscreen" aria-hidden />
        </button>
        <button
          className={styles.controlButton}
          onClick={onClose}
          aria-label={t('player.close')}
        >
          <Icon name="close" aria-hidden />
        </button>
      </div>
    </div>
  )
}
