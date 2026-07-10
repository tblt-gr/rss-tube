import { type ElementType, type ReactNode } from 'react'
import styles from './PageContainer.module.css'

type PageContainerVariant = 'default' | 'fill' | 'centered'

interface PageContainerProps {
  children: ReactNode
  sidebarOpen?: boolean
  variant?: PageContainerVariant
  mobileFlushTop?: boolean
  as?: ElementType
  className?: string
}

export function PageContainer({
  children,
  sidebarOpen = true,
  variant = 'default',
  mobileFlushTop = false,
  as: Tag = 'div',
  className,
}: PageContainerProps) {
  const classes = [
    styles.base,
    sidebarOpen && styles.withMenu,
    variant === 'fill' && styles.fill,
    variant === 'centered' && styles.centered,
    mobileFlushTop && styles.mobileFlushTop,
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return <Tag className={classes}>{children}</Tag>
}
