import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { useMediaQuery } from '@/hooks/use-media-query'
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
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const trackRef = useRef<HTMLDivElement | null>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const mode = !isSingleLine ? 'wrap' : isTouch ? 'touch' : 'desktop'
  const showArrows = interactive && mode === 'desktop'

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const maxScroll = el.scrollWidth - el.clientWidth
    setCanScrollLeft(el.scrollLeft > 1)
    setCanScrollRight(maxScroll > 1 && el.scrollLeft < maxScroll - 1)
  }, [])

  useEffect(() => {
    if (!showArrows) return
    const el = scrollRef.current
    if (!el || typeof ResizeObserver === 'undefined') return

    updateScrollState()
    const observer = new ResizeObserver(updateScrollState)
    observer.observe(el)
    if (trackRef.current) observer.observe(trackRef.current)
    el.addEventListener('scroll', updateScrollState, { passive: true })
    return () => {
      observer.disconnect()
      el.removeEventListener('scroll', updateScrollState)
    }
  }, [showArrows, updateScrollState])

  const scrollByPage = (direction: -1 | 1) => {
    const el = scrollRef.current
    if (!el) return
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: 'smooth' })
  }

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
