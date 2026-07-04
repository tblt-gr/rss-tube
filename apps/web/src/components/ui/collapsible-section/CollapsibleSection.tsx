import { type CSSProperties, type ReactNode, useId, useState } from 'react'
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
  collapsedContent?: ReactNode
  collapsedClassName?: string
  style?: CSSProperties
}

export function CollapsibleSection({
  title,
  children,
  defaultExpanded = true,
  headerClassName,
  bodyClassName,
  onTitleClick,
  titleAriaLabel,
  collapsedContent,
  collapsedClassName,
  style,
}: CollapsibleSectionProps) {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState(defaultExpanded)
  const bodyId = useId()
  const bodyClass = bodyClassName ?? styles.body
  const showCollapsedContent = !expanded && collapsedContent != null

  return (
    <div className={styles.container} style={style}>
      <div
        className={`${styles.header}${!expanded && !showCollapsedContent ? ` ${styles.headerCollapsed}` : ''}${headerClassName ? ` ${headerClassName}` : ''}`}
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
      {showCollapsedContent && (
        <div className={`${styles.collapsedContent}${collapsedClassName ? ` ${collapsedClassName}` : ''}`}>
          {collapsedContent}
        </div>
      )}
      <div id={bodyId} role="region" aria-label={title} className={bodyClass} hidden={!expanded}>
        {children}
      </div>
    </div>
  )
}
