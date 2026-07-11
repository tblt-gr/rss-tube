import { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import type { PlaylistWithVideos } from '@shared/schemas/playlist.schema'
import { useFeedVideos, useHideVideo } from '@/api/feed'
import { usePlaylist } from '@/api/playlists'
import { useSettings } from '@/api/settings'
import { CarouselSection } from '@/components/ui/carousel-section/CarouselSection'
import { EmptyState } from '@/features/feed/empty-state/EmptyState'
import { HIDE_TOAST_DURATION, useToastStore } from '@/stores/toast-store'
import { LIKES_SLUG, WATCH_LATER_SLUG } from '@/lib/constants'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { useVideoActions } from '@/hooks/use-video-actions'
import { getPreferredFeedColumns } from '@/lib/feed-columns-cache'
import { PageContainer } from '@/components/layout/page-container/PageContainer'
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
  canHide: boolean
}

export function Home({ sidebarOpen = true }: HomeProps) {
  const { t } = useTranslation()
  const menu = useContextMenuState<MenuState>()
  const push = useToastStore((s) => s.push)
  const { mutate: hideVideo } = useHideVideo()
  const { data: settings } = useSettings()
  const {
    handleAddToQueue,
    handleWatchLater,
    createStandardVideoMenuItems,
    playlistSelectorDialog,
  } = useVideoActions()

  const latestVideosQuery = useFeedVideos({
    page: 1,
    limit: SECTION_LIMIT,
    hideWatched: settings?.hideWatchedGlobal || undefined,
  })
  const watchLaterQuery = usePlaylist(WATCH_LATER_SLUG, {
    limit: SECTION_LIMIT,
    sort: 'dateAddedNewest',
  })
  const likesQuery = usePlaylist(LIKES_SLUG, { limit: SECTION_LIMIT, sort: 'dateAddedNewest' })

  const watchLaterVideos = useMemo(
    () => getRecentPlaylistVideos(watchLaterQuery.data),
    [watchLaterQuery.data],
  )
  const likedVideos = useMemo(() => getRecentPlaylistVideos(likesQuery.data), [likesQuery.data])

  const handleHide = useCallback(
    (video: Video) =>
      hideVideo(
        { id: video.id, isHidden: true },
        {
          onSuccess: () =>
            push(
              t('toast.videoHidden'),
              'success',
              video.thumbnailUrl ?? undefined,
              video.title,
              {
                label: t('toast.undo'),
                onClick: () => hideVideo({ id: video.id, isHidden: false }),
              },
              HIDE_TOAST_DURATION,
            ),
        },
      ),
    [hideVideo, push, t],
  )

  const makeContextMenuHandler = useCallback(
    (canHide: boolean) => (video: Video, anchor: HTMLElement) =>
      menu.open(anchor, { video, canHide }),
    [menu],
  )

  const menuItems = useMemo<ContextMenuEntry[]>(() => {
    const menuState = menu.data

    if (!menuState) return []

    return createStandardVideoMenuItems(menuState.video, {
      onHide: menuState.canHide ? handleHide : undefined,
    })
  }, [menu.data, createStandardVideoMenuItems, handleHide])

  const activeMenuVideoId = menu.data?.video.id ?? null
  const columnCount = getPreferredFeedColumns(settings?.feedColumns)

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
    <PageContainer as="main" sidebarOpen={sidebarOpen} mobileFlushTop className={styles.container}>
      {allEmpty && <EmptyState />}
      {(!allLoaded || latestVideosQuery.isError || latestVideos.length > 0) && (
        <CarouselSection
          sectionId="home-latest-videos"
          title={t('home.latestVideos')}
          seeAllHref="/subscriptions"
          videos={latestVideos}
          isLoading={latestVideosQuery.isLoading || latestVideosQuery.isError}
          onHide={handleHide}
          onWatchLater={handleWatchLater}
          onAddToQueue={handleAddToQueue}
          onContextMenu={makeContextMenuHandler(true)}
          activeVideoId={activeMenuVideoId}
          columnCount={columnCount}
        />
      )}
      {(!allLoaded || watchLaterQuery.isError || watchLaterVideos.length > 0) && (
        <CarouselSection
          sectionId="home-watch-later"
          title={t('home.watchLater')}
          seeAllHref={`/playlists/${WATCH_LATER_SLUG}`}
          videos={watchLaterVideos}
          isLoading={watchLaterQuery.isLoading || watchLaterQuery.isError}
          onWatchLater={handleWatchLater}
          onAddToQueue={handleAddToQueue}
          onContextMenu={makeContextMenuHandler(false)}
          activeVideoId={activeMenuVideoId}
          columnCount={columnCount}
        />
      )}
      {(!allLoaded || likesQuery.isError || likedVideos.length > 0) && (
        <CarouselSection
          sectionId="home-likes"
          title={t('home.likes')}
          seeAllHref={`/playlists/${LIKES_SLUG}`}
          videos={likedVideos}
          isLoading={likesQuery.isLoading || likesQuery.isError}
          onWatchLater={handleWatchLater}
          onAddToQueue={handleAddToQueue}
          onContextMenu={makeContextMenuHandler(false)}
          activeVideoId={activeMenuVideoId}
          columnCount={columnCount}
        />
      )}

      {menu.anchor && (
        <ContextMenu
          anchor={menu.anchor}
          items={menuItems}
          placement="bottom-end"
          onClose={menu.close}
        />
      )}

      {playlistSelectorDialog}
    </PageContainer>
  )
}
