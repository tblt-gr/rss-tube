import { type ReactNode, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import styles from './CollapsibleSection.module.css'

interface CollapsibleSectionProps {
  title: string
  children: ReactNode
  defaultExpanded?: boolean
  headerClassName?: string
  bodyClassName?: string
  onTitleClick?: () => void
  titleAriaLabel?: string
}

export function CollapsibleSection({
  title,
  children,
  defaultExpanded = true,
  headerClassName,
  bodyClassName,
  onTitleClick,
  titleAriaLabel,
}: CollapsibleSectionProps) {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState(defaultExpanded)
  const bodyId = useId()
  const bodyClass = bodyClassName ?? styles.body

  return (
    <div className={styles.container}>
      <div
        className={`${styles.header}${!expanded ? ` ${styles.headerCollapsed}` : ''}${headerClassName ? ` ${headerClassName}` : ''}`}
        data-expanded={expanded}
      >
        {onTitleClick ? (
          <button
            type="button"
            className={styles.title}
            onClick={onTitleClick}
            aria-label={titleAriaLabel ?? title}
          >
            {title}
          </button>
        ) : (
          <span className={styles.title}>{title}</span>
        )}
        <IconButton
          className={`${styles.chevron}${expanded ? ` ${styles.expanded}` : ''}`}
          aria-expanded={expanded}
          aria-controls={bodyId}
          onClick={() => setExpanded((prev) => !prev)}
          icon={'chevron-down'}
          size="lg"
          label={expanded ? t('common.collapse') : t('common.expand')}
        ></IconButton>
      </div>
      <div id={bodyId} role="region" aria-label={title} className={bodyClass} hidden={!expanded}>
        {children}
      </div>
    </div>
  )
}
