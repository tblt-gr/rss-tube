import type { ReactNode } from 'react'
import styles from './Chip.module.css'

interface ChipProps {
  active?: boolean
  muted?: boolean
  onClick: () => void
  children: ReactNode
}

export function Chip({ active = false, muted = false, onClick, children }: ChipProps) {
  return (
    <button
      type="button"
      className={[styles.chip, active ? styles.chipActive : '', muted ? styles.chipMuted : '']
        .filter(Boolean)
        .join(' ')}
      aria-pressed={active}
      onClick={onClick}
    >
      {children}
    </button>
  )
}
