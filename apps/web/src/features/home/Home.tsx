import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import type { PlaylistWithVideos } from '@shared/schemas/playlist.schema'
import { useFeedVideos, useHideVideo } from '@/api/feed'
import { useAddVideoToPlaylist, usePlaylist, usePlaylists } from '@/api/playlists'
import { Icon } from '@/components/ui/icon/Icon'
import { VideoCard } from '@/features/feed/video-card/VideoCard'
import { FeedSkeleton } from '@/components/skeleton/feed/FeedSkeleton'
import { usePlayerStore } from '@/stores/player-store'
import { useToastStore } from '@/stores/toast-store'
import { LIKES_SLUG, WATCH_LATER_SLUG } from '@/lib/constants'
import { ApiError } from '@/lib/api'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { PlaylistSelectorDialog } from '@/features/playlists/dialogs/PlaylistSelectorDialog'
import styles from './Home.module.css'

const SECTION_LIMIT = 10
const CARD_WIDTH = 240
const CARD_GAP = 8
const CARD_STEP = CARD_WIDTH + CARD_GAP

interface HomeProps {
  sidebarOpen?: boolean
}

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

function getRecentPlaylistVideos(playlist: PlaylistWithVideos | undefined): Video[] {
  return [...(playlist?.videos ?? [])]
    .sort((a, b) => new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime())
    .slice(0, SECTION_LIMIT)
    .map((item) => item.video)
}

function CarouselSection({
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

interface MenuState {
  video: Video
  anchor: HTMLElement
}

export function Home({ sidebarOpen = true }: HomeProps) {
  const { t } = useTranslation()
  const [menu, setMenu] = useState<MenuState | null>(null)
  const [saveToPlaylistVideo, setSaveToPlaylistVideo] = useState<Video | null>(null)
  const push = useToastStore((s) => s.push)
  usePlayerStore((s) => s.play)
  const addToQueue = usePlayerStore((s) => s.addToQueue)
  const { mutate: hideVideo } = useHideVideo()
  const { data: playlists = [] } = usePlaylists()
  const { mutate: addVideoToPlaylist } = useAddVideoToPlaylist()

  const latestVideosQuery = useFeedVideos({ page: 1, limit: SECTION_LIMIT, sort: 'createdAt' })
  const watchLaterQuery = usePlaylist(WATCH_LATER_SLUG, {
    limit: SECTION_LIMIT,
    sort: 'addedAt',
  })
  const likesQuery = usePlaylist(LIKES_SLUG, { limit: SECTION_LIMIT, sort: 'addedAt' })

  const watchLaterVideos = useMemo(
    () => getRecentPlaylistVideos(watchLaterQuery.data),
    [watchLaterQuery.data],
  )
  const likedVideos = useMemo(() => getRecentPlaylistVideos(likesQuery.data), [likesQuery.data])

  const handleHide = useCallback(
    (video: Video) =>
      hideVideo(
        { id: video.id, isHidden: true },
        { onSuccess: () => push(t('toast.videoHidden')) },
      ),
    [hideVideo, push, t],
  )

  const handleWatchLater = useCallback(
    (video: Video) => {
      const watchLater = playlists.find((p) => p.type === 'WATCH_LATER')
      if (!watchLater) {
        push(t('common.error'), 'error')
        return
      }
      addVideoToPlaylist(
        { playlistSlug: watchLater.slug, videoId: video.id },
        {
          onSuccess: () =>
            push(t('toast.addedToWatchLater'), 'success', video.thumbnailUrl ?? undefined),
          onError: (error: Error) => {
            if (error instanceof ApiError && error.status === 409) {
              push(t('toast.alreadyInWatchLater'), 'success', video.thumbnailUrl ?? undefined)
            } else {
              push(t('common.error'), 'error')
            }
          },
        },
      )
    },
    [playlists, addVideoToPlaylist, push, t],
  )

  const handleAddToQueue = useCallback(
    (video: Video) => {
      addToQueue(video)
      push(t('toast.addedToQueue'))
    },
    [addToQueue, push, t],
  )

  const handleSaveToPlaylist = useCallback((video: Video) => {
    setSaveToPlaylistVideo(video)
  }, [])

  const handleContextMenu = useCallback((video: Video, anchor: HTMLElement) => {
    setMenu({ video, anchor })
  }, [])

  const menuItems = useMemo<ContextMenuEntry[]>(
    () =>
      menu
        ? [
            {
              icon: <Icon name="queue-add" aria-hidden />,
              label: t('feed.contextMenu.addToQueue'),
              onClick: () => {
                addToQueue(menu.video)
                push(t('toast.addedToQueue'))
              },
            },
            {
              icon: <Icon name="watch-later" aria-hidden />,
              label: t('feed.contextMenu.watchLater'),
              onClick: () => handleWatchLater(menu.video),
            },
            {
              icon: <Icon name="save-to-playlist" aria-hidden />,
              label: t('feed.contextMenu.saveToPlaylist'),
              onClick: () => handleSaveToPlaylist(menu.video),
            },
            { separator: true as const },
            {
              icon: <Icon name="hide" aria-hidden />,
              label: t('feed.contextMenu.hideVideo'),
              onClick: () => handleHide(menu.video),
            },
          ]
        : [],
    [menu, addToQueue, handleWatchLater, handleSaveToPlaylist, handleHide, t],
  )

  return (
    <main className={sidebarOpen ? styles.containerWithMenu : styles.container}>
      <CarouselSection
        sectionId="home-latest-videos"
        title={t('home.latestVideos')}
        seeAllHref="/subscriptions"
        videos={latestVideosQuery.data?.videos ?? []}
        isLoading={latestVideosQuery.isLoading}
        onHide={handleHide}
        onWatchLater={handleWatchLater}
        onAddToQueue={handleAddToQueue}
        onContextMenu={handleContextMenu}
        activeVideoId={menu?.video.id}
      />
      <CarouselSection
        sectionId="home-watch-later"
        title={t('home.watchLater')}
        seeAllHref={`/playlists/${WATCH_LATER_SLUG}`}
        videos={watchLaterVideos}
        isLoading={watchLaterQuery.isLoading}
        onHide={handleHide}
        onWatchLater={handleWatchLater}
        onAddToQueue={handleAddToQueue}
        onContextMenu={handleContextMenu}
        activeVideoId={menu?.video.id}
      />
      <CarouselSection
        sectionId="home-likes"
        title={t('home.likes')}
        seeAllHref={`/playlists/${LIKES_SLUG}`}
        videos={likedVideos}
        isLoading={likesQuery.isLoading}
        onHide={handleHide}
        onWatchLater={handleWatchLater}
        onAddToQueue={handleAddToQueue}
        onContextMenu={handleContextMenu}
        activeVideoId={menu?.video.id}
      />

      {menu && <ContextMenu anchor={menu.anchor} items={menuItems} onClose={() => setMenu(null)} />}

      {saveToPlaylistVideo && (
        <PlaylistSelectorDialog
          videoId={saveToPlaylistVideo.id}
          videoTitle={saveToPlaylistVideo.title}
          videoThumbnailUrl={saveToPlaylistVideo.thumbnailUrl ?? undefined}
          onClose={() => setSaveToPlaylistVideo(null)}
        />
      )}
    </main>
  )
}
