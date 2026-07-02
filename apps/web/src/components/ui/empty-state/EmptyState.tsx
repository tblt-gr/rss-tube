import { type ReactNode } from 'react'
import { Icon, type IconName } from '@/components/ui/icon/Icon'
import styles from './EmptyState.module.css'

interface EmptyStateProps {
  icon?: IconName
  title: string
  description?: ReactNode
}

export function EmptyState({ icon, title, description }: EmptyStateProps) {
  return (
    <div className={styles.container}>
      <div className={styles.content}>
        {icon && <Icon name={icon} className={styles.icon} aria-hidden />}
        <p className={styles.title}>{title}</p>
        {description && <p className={styles.description}>{description}</p>}
      </div>
    </div>
  )
}
