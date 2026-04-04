import styles from './equalizer.module.css'

interface EqualizerProps {
  isPlaying: boolean
  'aria-label'?: string
}

export function Equalizer({ isPlaying, 'aria-label': ariaLabel }: EqualizerProps) {
  return (
    <svg
      className={`${styles.equalizer}${!isPlaying ? ` ${styles.paused}` : ''}`}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 16 16"
      width="16"
      height="16"
      aria-label={ariaLabel}
      role="img"
    >
      <rect className={styles.bar} x="1" width="4" height="16" />
      <rect className={`${styles.bar} ${styles.bar2}`} x="6" width="4" height="16" />
      <rect className={`${styles.bar} ${styles.bar3}`} x="11" width="4" height="16" />
    </svg>
  )
}
