import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import type { PlaylistWithVideos } from '@shared/schemas/playlist.schema'
import { useFeedVideos, useHideVideo } from '@/api/feed'
import { usePlaylist } from '@/api/playlists'
import { CarouselSection } from '@/components/ui/carousel-section/CarouselSection'
import { EmptyState } from '@/features/feed/empty-state/EmptyState'
import { useToastStore } from '@/stores/toast-store'
import { LIKES_SLUG, WATCH_LATER_SLUG } from '@/lib/constants'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { useVideoActions } from '@/hooks/use-video-actions'
import styles from './Home.module.css'

const SECTION_LIMIT = 10

interface HomeProps {
  sidebarOpen?: boolean
}

function getRecentPlaylistVideos(playlist: PlaylistWithVideos | undefined): Video[] {
  return [...(playlist?.videos ?? [])]
    .sort((a, b) => new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime())
    .slice(0, SECTION_LIMIT)
    .map((item) => item.video)
}

interface MenuState {
  video: Video
  anchor: HTMLElement
  canHide: boolean
}

export function Home({ sidebarOpen = true }: HomeProps) {
  const { t } = useTranslation()
  const [menu, setMenu] = useState<MenuState | null>(null)
  const push = useToastStore((s) => s.push)
  const { mutate: hideVideo } = useHideVideo()
  const {
    handleAddToQueue,
    handleWatchLater,
    createStandardVideoMenuItems,
    playlistSelectorDialog,
  } = useVideoActions()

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

  const makeContextMenuHandler = useCallback(
    (canHide: boolean) => (video: Video, anchor: HTMLElement) =>
      setMenu({ video, anchor, canHide }),
    [],
  )

  const menuItems = useMemo<ContextMenuEntry[]>(
    () =>
      menu
        ? createStandardVideoMenuItems(menu.video, {
            onHide: menu.canHide ? handleHide : undefined,
          })
        : [],
    [menu, createStandardVideoMenuItems, handleHide],
  )

  const latestVideos = latestVideosQuery.data?.videos ?? []
  const allLoaded =
    !latestVideosQuery.isLoading && !watchLaterQuery.isLoading && !likesQuery.isLoading
  const hasError = latestVideosQuery.isError || watchLaterQuery.isError || likesQuery.isError
  const allEmpty =
    allLoaded &&
    !hasError &&
    latestVideos.length === 0 &&
    watchLaterVideos.length === 0 &&
    likedVideos.length === 0

  return (
    <main className={sidebarOpen ? styles.containerWithMenu : styles.container}>
      {allEmpty && <EmptyState />}
      {(!allLoaded || latestVideosQuery.isError || latestVideos.length > 0) && (
        <CarouselSection
          sectionId="home-latest-videos"
          title={t('home.latestVideos')}
          seeAllHref="/subscriptions"
          videos={latestVideos}
          isLoading={latestVideosQuery.isLoading}
          onHide={handleHide}
          onWatchLater={handleWatchLater}
          onAddToQueue={handleAddToQueue}
          onContextMenu={makeContextMenuHandler(true)}
          activeVideoId={menu?.video.id}
        />
      )}
      {(!allLoaded || watchLaterQuery.isError || watchLaterVideos.length > 0) && (
        <CarouselSection
          sectionId="home-watch-later"
          title={t('home.watchLater')}
          seeAllHref={`/playlists/${WATCH_LATER_SLUG}`}
          videos={watchLaterVideos}
          isLoading={watchLaterQuery.isLoading}
          onWatchLater={handleWatchLater}
          onAddToQueue={handleAddToQueue}
          onContextMenu={makeContextMenuHandler(false)}
          activeVideoId={menu?.video.id}
        />
      )}
      {(!allLoaded || likesQuery.isError || likedVideos.length > 0) && (
        <CarouselSection
          sectionId="home-likes"
          title={t('home.likes')}
          seeAllHref={`/playlists/${LIKES_SLUG}`}
          videos={likedVideos}
          isLoading={likesQuery.isLoading}
          onWatchLater={handleWatchLater}
          onAddToQueue={handleAddToQueue}
          onContextMenu={makeContextMenuHandler(false)}
          activeVideoId={menu?.video.id}
        />
      )}

      {menu && <ContextMenu anchor={menu.anchor} items={menuItems} onClose={() => setMenu(null)} />}

      {playlistSelectorDialog}
    </main>
  )
}
