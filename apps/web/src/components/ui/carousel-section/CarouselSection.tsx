import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { usePlayerStore } from '@/stores/player-store'
import { FeedSkeleton } from '@/components/skeleton/feed/FeedSkeleton'
import { VideoCard } from '@/features/feed/video-card/VideoCard'
import { Icon } from '@/components/ui/icon/Icon'
import styles from './CarouselSection.module.css'

const CARD_WIDTH = 240
const CARD_GAP = 8
const CARD_STEP = CARD_WIDTH + CARD_GAP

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
}: CarouselSectionProps) {
  const { t } = useTranslation()
  const [index, setIndex] = useState(0)
  const [maxIndex, setMaxIndex] = useState(0)
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const play = usePlayerStore((s) => s.play)
  const canGoPrevious = index > 0
  const canGoNext = index < maxIndex

  const updateMaxIndex = useCallback(() => {
    const viewportWidth = viewportRef.current?.clientWidth ?? 0
    const visibleCards =
      viewportWidth > 0 ? Math.max(1, Math.floor((viewportWidth + CARD_GAP) / CARD_STEP)) : 1
    const nextMaxIndex = Math.max(0, videos.length - visibleCards)
    setMaxIndex(nextMaxIndex)
    setIndex((prev) => Math.min(prev, nextMaxIndex))
  }, [videos.length])

  useEffect(() => {
    updateMaxIndex()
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

      {isLoading && <FeedSkeleton />}
      {!isLoading && (
        <div className={styles.carouselShell}>
          <button
            type="button"
            className={`${styles.navButton} ${styles.navButtonLeft}`}
            aria-label={t('home.previous')}
            disabled={!canGoPrevious}
            onClick={() => setIndex((prev) => Math.max(0, prev - 1))}
          >
            <Icon name="chevron-left" aria-hidden />
          </button>
          <div className={styles.viewport} ref={viewportRef}>
            <div
              className={styles.track}
              style={{ transform: `translateX(calc(${index} * -1 * (min(240px, 72vw) + 8px)))` }}
            >
              {videos.map((video) => (
                <div className={styles.card} key={video.id}>
                  <VideoCard
                    video={video}
                    onPlay={play}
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
          <button
            type="button"
            className={`${styles.navButton} ${styles.navButtonRight}`}
            aria-label={t('home.next')}
            disabled={!canGoNext}
            onClick={() => setIndex((prev) => Math.min(maxIndex, prev + 1))}
          >
            <Icon name="chevron-right" aria-hidden />
          </button>
        </div>
      )}
    </section>
  )
}
