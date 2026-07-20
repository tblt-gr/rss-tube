import styles from './ProgressBar.module.css'

interface ProgressBarProps {
  value: number
  className?: string
  'aria-label'?: string
  'aria-valuenow'?: number
  'aria-valuemin'?: number
  'aria-valuemax'?: number
}

export function ProgressBar({
  value,
  className,
  'aria-label': ariaLabel,
  'aria-valuenow': ariaValuenow,
  'aria-valuemin': ariaValuemin = 0,
  'aria-valuemax': ariaValuemax,
}: ProgressBarProps) {
  return (
    <div
      className={className ? `${styles.track} ${className}` : styles.track}
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuenow={ariaValuenow}
      aria-valuemin={ariaValuemin}
      aria-valuemax={ariaValuemax}
    >
      <div className={styles.fill} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  )
}
