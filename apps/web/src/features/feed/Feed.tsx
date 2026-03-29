import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { useFeedVideos, useHideVideo } from '@/api/feed'
import { usePlaylists, useAddVideoToPlaylist } from '@/api/playlists'
import { usePlayerStore } from '@/stores/playerStore'
import { useToastStore } from '@/stores/toast.store'
import { ContextMenu, type ContextMenuEntry } from '@/components/ContextMenu'
import { Icon } from '@/components/Icon'
import { PlaylistSelectorDialog } from '@/features/playlists/PlaylistSelectorDialog'
import { EmptyState } from './EmptyState'
import { FeedGrid } from './FeedGrid'
import { Pagination } from './Pagination'
import { WATCH_LATER_NAME } from '@/lib/constants'
import styles from './Feed.module.css'

const DEFAULT_LIMIT = 30

interface MenuState {
  video: Video
  anchor: HTMLElement
}

interface FeedProps {
  sidebarOpen?: boolean
}

export function Feed({ sidebarOpen = true }: FeedProps) {
  const { t } = useTranslation()
  const [page, setPage] = useState(1)
  const [menu, setMenu] = useState<MenuState | null>(null)
  const [saveToPlaylistVideo, setSaveToPlaylistVideo] = useState<Video | null>(null)
  const play = usePlayerStore((s) => s.play)
  const addToQueue = usePlayerStore((s) => s.addToQueue)
  const push = useToastStore((s) => s.push)
  const { mutate: hideVideo } = useHideVideo()
  const { data: playlists = [] } = usePlaylists()
  const { mutate: addVideoToPlaylist } = useAddVideoToPlaylist()

  const { data, isLoading, isError } = useFeedVideos({ page, limit: DEFAULT_LIMIT })

  const handlePlay = useCallback(
    (video: Video) => play(video),
    [play],
  )

  const handleHide = useCallback(
    (video: Video) =>
      hideVideo({ id: video.id, isHidden: true }, { onSuccess: () => push(t('toast.videoHidden')) }),
    [hideVideo, push, t],
  )

  const handleWatchLater = useCallback(
    (video: Video) => {
      const watchLater = playlists.find((p) => p.name === WATCH_LATER_NAME)
      if (watchLater) {
        addVideoToPlaylist(
          { playlistId: watchLater.id, videoId: video.id },
          {
            onSuccess: () =>
              push(t('toast.addedToWatchLater'), 'success', video.thumbnailUrl ?? undefined),
            onError: (error: Error) => {
              if (error.message.includes('already')) {
                push(t('toast.alreadyInWatchLater'), 'success', video.thumbnailUrl ?? undefined)
              } else {
                push(error.message, 'error')
              }
            },
          },
        )
      }
    },
    [playlists, addVideoToPlaylist, push, t],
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
              onClick: () => addToQueue(menu.video),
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
              icon: <Icon name="hide" showStrikethrough aria-hidden />,
              label: t('feed.contextMenu.hideVideo'),
              onClick: () => handleHide(menu.video),
            },
          ]
        : [],
    [menu, addToQueue, handleWatchLater, handleSaveToPlaylist, handleHide, t],
  )

  return (
    <div className={sidebarOpen ? styles.containerWithMenu : styles.container}>
      {isLoading && <div className={styles.loading}>{t('feed.loading')}</div>}
      {isError && <div className={styles.error}>{t('feed.error')}</div>}
      {data?.videos.length === 0 && <EmptyState />}
      {data && data.videos.length > 0 && (
        <>
          <FeedGrid
            videos={data.videos}
            activeVideoId={menu?.video.id ?? null}
            onPlay={handlePlay}
            onHide={handleHide}
            onWatchLater={handleWatchLater}
            onAddToQueue={addToQueue}
            onContextMenu={handleContextMenu}
          />
          <Pagination page={data.page} totalPages={data.totalPages} onPageChange={setPage} />
        </>
      )}

      {menu && (
        <ContextMenu
          anchor={menu.anchor}
          items={menuItems}
          onClose={() => setMenu(null)}
        />
      )}

      {saveToPlaylistVideo && (
        <PlaylistSelectorDialog
          videoId={saveToPlaylistVideo.id}
          videoTitle={saveToPlaylistVideo.title}
          videoThumbnailUrl={saveToPlaylistVideo.thumbnailUrl ?? undefined}
          onClose={() => setSaveToPlaylistVideo(null)}
        />
      )}
    </div>
  )
}
