import {
  type CSSProperties,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { usePlayerStore } from '@/stores/player-store'
import { CarouselSkeleton } from '@/components/skeleton/carousel/CarouselSkeleton'
import { VideoCard } from '@/features/feed/video-card/VideoCard'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { getResponsiveFeedColumnCount } from '@/lib/responsive-feed-columns'
import { useMediaQuery } from '@/hooks/use-media-query'
import { BREAKPOINT_QUERY } from '@/lib/breakpoints'
import styles from './CarouselSection.module.css'

const CARD_MIN_WIDTH = 280
const CARD_GAP = 16

interface CarouselSectionProps {
  sectionId: string
  title: string
  seeAllHref: string
  videos: Video[]
  isLoading?: boolean
  onHide?: (video: Video) => void
  onWatchLater?: (video: Video) => void
  onAddToQueue?: (video: Video) => void
  onContextMenu?: (video: Video, anchor: HTMLElement) => void
  activeVideoId?: number | null
  columnCount?: number
}

export function CarouselSection({
  sectionId,
  title,
  seeAllHref,
  videos,
  isLoading,
  onHide,
  onWatchLater,
  onAddToQueue,
  onContextMenu,
  activeVideoId,
  columnCount,
}: CarouselSectionProps) {
  const { t } = useTranslation()
  const isMobile = useMediaQuery(BREAKPOINT_QUERY.lg)
  const [index, setIndex] = useState(0)
  const [maxIndex, setMaxIndex] = useState(0)
  const [cardWidth, setCardWidth] = useState(CARD_MIN_WIDTH)
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const queueNext = usePlayerStore((s) => s.queueNext)
  const canGoPrevious = index > 0
  const canGoNext = index < maxIndex

  const updateMaxIndex = useCallback(() => {
    const viewportWidth = viewportRef.current?.clientWidth ?? 0
    const visibleCards =
      columnCount !== undefined
        ? getResponsiveFeedColumnCount(columnCount, viewportWidth)
        : viewportWidth > 0
          ? Math.max(1, Math.floor((viewportWidth + CARD_GAP) / (CARD_MIN_WIDTH + CARD_GAP)))
          : 1
    const nextCardWidth =
      visibleCards > 0
        ? (viewportWidth - CARD_GAP * (visibleCards - 1)) / visibleCards
        : CARD_MIN_WIDTH
    const clampedCardWidth = Math.max(CARD_MIN_WIDTH, nextCardWidth || CARD_MIN_WIDTH)
    const fittedVisibleCards =
      viewportWidth > 0
        ? Math.max(1, Math.floor((viewportWidth + CARD_GAP) / (clampedCardWidth + CARD_GAP)))
        : 1
    const actualVisibleCards = Math.min(visibleCards, fittedVisibleCards)
    const nextMaxIndex = Math.max(0, videos.length - actualVisibleCards)
    setCardWidth(clampedCardWidth)
    setMaxIndex(nextMaxIndex)
    setIndex((prev) => Math.min(prev, nextMaxIndex))
  }, [columnCount, videos.length])

  const trackStyle: CSSProperties = isMobile
    ? {}
    : { transform: `translateX(-${index * (cardWidth + CARD_GAP)}px)` }

  useLayoutEffect(() => {
    updateMaxIndex()
  }, [updateMaxIndex])

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport || typeof ResizeObserver === 'undefined') return

    const observer = new ResizeObserver(updateMaxIndex)
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [updateMaxIndex])

  return (
    <section className={styles.section} aria-labelledby={`${sectionId}-title`}>
      <div className={styles.sectionHeader}>
        <h2 id={`${sectionId}-title`} className={styles.sectionTitle}>
          {title}
        </h2>
        <Link className={styles.seeAll} to={seeAllHref}>
          {t('home.seeAll')}
        </Link>
      </div>

      {isLoading && <CarouselSkeleton count={columnCount} columnCount={columnCount} />}
      {!isLoading && (
        <div className={styles.carouselShell}>
          {!isMobile && (
            <IconButton
              className={`${styles.navButton} ${styles.navButtonLeft}`}
              label={t('home.previous')}
              disabled={!canGoPrevious}
              variant="blurred"
              size="lg"
              icon="chevron-left"
              onClick={() => setIndex((prev) => Math.max(0, prev - 1))}
            />
          )}
          <div
            className={`${styles.viewport} ${isMobile ? styles.viewportScroll : ''}`}
            ref={viewportRef}
            data-hscroll={isMobile ? '' : undefined}
          >
            <div className={styles.track} style={trackStyle}>
              {videos.map((video) => (
                <div className={styles.card} key={video.id} style={{ flexBasis: `${cardWidth}px` }}>
                  <VideoCard
                    video={video}
                    onPlay={queueNext}
                    onHide={onHide}
                    onWatchLater={onWatchLater}
                    onAddToQueue={onAddToQueue}
                    onContextMenu={onContextMenu}
                    menuOpen={video.id === activeVideoId}
                  />
                </div>
              ))}
            </div>
          </div>
          {!isMobile && (
            <IconButton
              className={`${styles.navButton} ${styles.navButtonRight}`}
              label={t('home.next')}
              disabled={!canGoNext}
              variant="blurred"
              size="lg"
              icon="chevron-right"
              onClick={() => setIndex((prev) => Math.min(maxIndex, prev + 1))}
            />
          )}
        </div>
      )}
    </section>
  )
}
