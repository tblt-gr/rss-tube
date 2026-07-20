import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ProgressBar } from '@/components/ui/progress-bar/ProgressBar'
import styles from './VideoThumbnail.module.css'

interface VideoThumbnailProps {
  thumbnailUrl: string | null
  title: string
  onClick: () => void
  buttonLabel?: string
  overlay?: ReactNode
  duration?: number | null
  savedPosition?: number | null
  alt?: string
  ariaHidden?: boolean
  tabIndex?: number
  variant?: 'feed' | 'default' | 'compact' | 'large' | 'queue'
}

export function VideoThumbnail({
  thumbnailUrl,
  title,
  onClick,
  buttonLabel,
  overlay,
  duration,
  savedPosition,
  alt = '',
  ariaHidden,
  tabIndex,
  variant = 'default',
}: VideoThumbnailProps) {
  const { t } = useTranslation()
  const progress = savedPosition != null && savedPosition > 0 && duration != null && duration > 0

  return (
    <button
      className={`${styles.button} ${styles[variant]}`}
      type="button"
      onClick={onClick}
      aria-label={ariaHidden ? undefined : (buttonLabel ?? title)}
      aria-hidden={ariaHidden}
      tabIndex={tabIndex}
    >
      <span className={styles.wrapper}>
        {thumbnailUrl ? (
          <img className={styles.image} src={thumbnailUrl} alt={alt} loading="lazy" />
        ) : (
          <span className={styles.placeholder} aria-hidden="true" />
        )}
        {overlay}
        {progress && (
          <ProgressBar
            value={(savedPosition / duration) * 100}
            className={styles.progressBar}
            aria-label={t('videoCard.watchProgress')}
            aria-valuenow={savedPosition}
            aria-valuemax={duration}
          />
        )}
      </span>
    </button>
  )
}
