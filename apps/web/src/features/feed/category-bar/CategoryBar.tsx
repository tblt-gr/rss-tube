import { type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { useMediaQuery } from '@/hooks/use-media-query'
import { useHorizontalScroll } from '@/hooks/use-horizontal-scroll'
import { BREAKPOINT_QUERY } from '@/lib/breakpoints'
import styles from './CategoryBar.module.css'

interface CategoryBarProps {
  children: ReactNode
  ariaLabel?: string
  interactive?: boolean
}

export function CategoryBar({ children, ariaLabel, interactive = true }: CategoryBarProps) {
  const { t } = useTranslation()
  const isSingleLine = useMediaQuery(BREAKPOINT_QUERY.md)
  const isTouch = useMediaQuery('(hover: none) and (pointer: coarse)')

  const mode = !isSingleLine ? 'wrap' : isTouch ? 'touch' : 'desktop'
  const showArrows = interactive && mode === 'desktop'
  const { scrollRef, trackRef, canScrollLeft, canScrollRight, scrollByPage } =
    useHorizontalScroll(showArrows)

  const chipBarClass =
    mode === 'wrap'
      ? styles.chipBarWrap
      : mode === 'touch'
        ? styles.chipBarTouch
        : styles.chipBarDesktop

  return (
    <div className={styles.shell}>
      {showArrows && canScrollLeft && (
        <IconButton
          className={`${styles.navButton} ${styles.navButtonLeft}`}
          label={t('feed.categoryNavPrevious')}
          variant="transparent"
          size="sm"
          icon="chevron-left"
          onClick={() => scrollByPage(-1)}
        />
      )}
      <div
        ref={scrollRef}
        className={`${styles.chipBar} ${chipBarClass}`}
        data-hscroll={mode === 'touch' ? 'true' : undefined}
        role={interactive ? 'toolbar' : undefined}
        aria-label={interactive ? ariaLabel : undefined}
        aria-hidden={interactive ? undefined : true}
      >
        <div
          ref={trackRef}
          className={`${styles.track} ${mode === 'wrap' ? styles.trackWrap : ''}`}
        >
          {children}
        </div>
      </div>
      {showArrows && canScrollRight && (
        <IconButton
          className={`${styles.navButton} ${styles.navButtonRight}`}
          label={t('feed.categoryNavNext')}
          variant="transparent"
          size="sm"
          icon="chevron-right"
          onClick={() => scrollByPage(1)}
        />
      )}
    </div>
  )
}
