import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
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
  const progress = savedPosition != null && savedPosition > 0 && duration != null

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
          <div
            className={styles.progressBar}
            role="progressbar"
            aria-valuenow={savedPosition}
            aria-valuemin={0}
            aria-valuemax={duration}
            aria-label={t('videoCard.watchProgress')}
          >
            <div
              className={styles.progressFill}
              style={{ width: `${Math.min(100, (savedPosition / duration) * 100)}%` }}
            />
          </div>
        )}
      </span>
    </button>
  )
}
