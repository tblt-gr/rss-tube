import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { useMediaQuery } from '@/hooks/use-media-query'
import styles from './SuggestionsSourceChips.module.css'

interface SuggestionsSourceChipsProps {
  children: ReactNode
}

export function SuggestionsSourceChips({ children }: SuggestionsSourceChipsProps) {
  const { t } = useTranslation()
  const isTouch = useMediaQuery('(hover: none) and (pointer: coarse)')
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const trackRef = useRef<HTMLDivElement | null>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const maxScroll = el.scrollWidth - el.clientWidth
    setCanScrollLeft(el.scrollLeft > 1)
    setCanScrollRight(maxScroll > 1 && el.scrollLeft < maxScroll - 1)
  }, [])

  useEffect(() => {
    if (isTouch) return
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
  }, [isTouch, updateScrollState])

  const scrollBy = (direction: -1 | 1) => {
    const el = scrollRef.current
    if (!el) return
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: 'smooth' })
  }

  return (
    <div className={styles.shell}>
      {!isTouch && canScrollLeft && (
        <IconButton
          className={`${styles.navButton} ${styles.navButtonLeft}`}
          label={t('player.suggestionsSourceScrollLeft')}
          variant="transparent"
          size="sm"
          icon="chevron-left"
          onClick={() => scrollBy(-1)}
        />
      )}
      <div
        ref={scrollRef}
        className={`${styles.chipBar} ${isTouch ? styles.chipBarTouch : styles.chipBarDesktop}`}
        data-hscroll={isTouch ? 'true' : undefined}
        role="group"
        aria-label={t('player.suggestionsSourceLabel')}
      >
        <div ref={trackRef} className={styles.track}>
          {children}
        </div>
      </div>
      {!isTouch && canScrollRight && (
        <IconButton
          className={`${styles.navButton} ${styles.navButtonRight}`}
          label={t('player.suggestionsSourceScrollRight')}
          variant="transparent"
          size="sm"
          icon="chevron-right"
          onClick={() => scrollBy(1)}
        />
      )}
    </div>
  )
}
