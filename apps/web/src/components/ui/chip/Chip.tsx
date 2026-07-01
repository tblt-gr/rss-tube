import type { ReactNode } from 'react'
import styles from './Chip.module.css'

interface ChipProps {
  active?: boolean
  muted?: boolean
  noHover?: boolean
  onClick?: () => void
  onRemove?: () => void
  removeAriaLabel?: string
  className?: string
  children: ReactNode
}

export function Chip({
  active = false,
  muted = false,
  noHover = false,
  onClick,
  onRemove,
  removeAriaLabel,
  className,
  children,
}: ChipProps) {
  const Component = onClick ? 'button' : 'span'

  return (
    <Component
      type={onClick ? 'button' : undefined}
      className={[
        styles.chip,
        active ? styles.chipActive : '',
        muted ? styles.chipMuted : '',
        noHover ? styles.chipNoHover : '',
        onRemove ? styles.chipRemovable : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      aria-pressed={onClick ? active : undefined}
      onClick={onClick}
    >
      {children}
      {onRemove && (
        <button
          type="button"
          className={styles.chipRemoveButton}
          onClick={(e) => {
            e.stopPropagation()
            onRemove()
          }}
          aria-label={removeAriaLabel}
        >
          ×
        </button>
      )}
    </Component>
  )
}
