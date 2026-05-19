import { type ReactNode, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconButton } from '@/components/ui/icon-button/IconButton.tsx'
import styles from './CollapsibleSection.module.css'

interface CollapsibleSectionProps {
  title: string
  titleMeta?: string
  children: ReactNode
  defaultExpanded?: boolean
  bodyClassName?: string
}

export function CollapsibleSection({
  title,
  titleMeta,
  children,
  defaultExpanded = true,
  bodyClassName,
}: CollapsibleSectionProps) {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState(defaultExpanded)
  const bodyId = useId()
  const bodyClass = bodyClassName ?? styles.body

  return (
    <div className={styles.container}>
      <div className={`${styles.header}${!expanded ? ` ${styles.headerCollapsed}` : ''}`}>
        <span className={styles.title}>{title}</span>
        {titleMeta && <span className={styles.titleMeta}>{titleMeta}</span>}
        <IconButton
          className={`${styles.chevron}${expanded ? ` ${styles.expanded}` : ''}`}
          aria-expanded={expanded}
          aria-controls={bodyId}
          onClick={() => setExpanded((prev) => !prev)}
          icon={'chevron-down'}
          size="md"
          label={expanded ? t('common.collapse') : t('common.expand')}
        ></IconButton>
      </div>
      <div id={bodyId} role="region" aria-label={title} className={bodyClass} hidden={!expanded}>
        {children}
      </div>
    </div>
  )
}
