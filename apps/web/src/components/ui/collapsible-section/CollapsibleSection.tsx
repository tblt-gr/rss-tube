import { useId, useState, type ReactNode } from 'react'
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
  const [expanded, setExpanded] = useState(defaultExpanded)
  const bodyId = useId()
  const bodyClass = bodyClassName ? `${styles.body} ${bodyClassName}` : styles.body

  return (
    <div className={styles.container}>
      <button
        className={styles.header}
        aria-expanded={expanded}
        aria-controls={bodyId}
        onClick={() => setExpanded((prev) => !prev)}
      >
        <span className={styles.title}>{title}</span>
        {titleMeta && <span className={styles.titleMeta}>{titleMeta}</span>}
        <span
          className={`${styles.chevron}${expanded ? ` ${styles.expanded}` : ''}`}
          aria-hidden="true"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path
              d="M6 9l6 6 6-6"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </button>
      <div id={bodyId} role="region" aria-label={title} className={bodyClass} hidden={!expanded}>
        {children}
      </div>
    </div>
  )
}
