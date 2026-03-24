import { useCallback, useState } from 'react'
import type { Video } from '@shared/schemas/video.schema'
import { useFeedVideos, useHideVideo } from '@/api/feed'
import { usePlaylists, useAddVideoToPlaylist } from '@/api/playlists'
import { usePlayerStore } from '@/stores/playerStore'
import { ContextMenu, type ContextMenuEntry } from '@/components/ContextMenu'
import { PlaylistSelectorDialog } from '@/features/playlists/PlaylistSelectorDialog'
import { EmptyState } from './EmptyState'
import { FeedGrid } from './FeedGrid'
import { Pagination } from './Pagination'
import styles from './Feed.module.css'

const DEFAULT_LIMIT = 30
const WATCH_LATER_NAME = 'À regarder plus tard'

interface MenuState {
  video: Video
  anchor: HTMLElement
}

interface FeedProps {
  sidebarOpen?: boolean
}

export function Feed({ sidebarOpen = true }: FeedProps) {
  const [page, setPage] = useState(1)
  const [menu, setMenu] = useState<MenuState | null>(null)
  const [saveToPlaylistVideo, setSaveToPlaylistVideo] = useState<Video | null>(null)
  const play = usePlayerStore((s) => s.play)
  const { mutate: hideVideo } = useHideVideo()
  const { data: playlists = [] } = usePlaylists()
  const { mutate: addVideoToPlaylist } = useAddVideoToPlaylist()

  const { data, isLoading, isError } = useFeedVideos({ page, limit: DEFAULT_LIMIT })

  const handlePlay = useCallback(
    (video: Video) => play(video),
    [play],
  )

  const handleHide = useCallback(
    (video: Video) => hideVideo({ id: video.id, isHidden: true }),
    [hideVideo],
  )

  const handleWatchLater = useCallback(
    (video: Video) => {
      const watchLater = playlists.find((p) => p.name === WATCH_LATER_NAME)
      if (watchLater) {
        addVideoToPlaylist({ playlistId: watchLater.id, videoId: video.id })
      }
    },
    [playlists, addVideoToPlaylist],
  )

  const handleSaveToPlaylist = useCallback((video: Video) => {
    setSaveToPlaylistVideo(video)
  }, [])

  const handleContextMenu = useCallback((video: Video, anchor: HTMLElement) => {
    setMenu({ video, anchor })
  }, [])

  const menuItems: ContextMenuEntry[] = menu
    ? [
        {
          icon: (
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M4 6h16v2H4V6Zm0 4h16v2H4v-2Zm0 4h10v2H4v-2Zm14 0v-3h-2v3h-3v2h3v3h2v-3h3v-2h-3Z" />
            </svg>
          ),
          label: 'Ajouter a la file d\'attente',
          onClick: () => {},
        },
        {
          icon: (
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2Zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8Zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67V7Z" />
            </svg>
          ),
          label: 'Enregistrer dans "À regarder plus tard"',
          onClick: () => handleWatchLater(menu.video),
        },
        {
          icon: (
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M14 10H2v2h12v-2Zm0-4H2v2h12V6Zm4 8v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4ZM2 16h8v-2H2v2Z" />
            </svg>
          ),
          label: 'Enregistrer dans une playlist',
          onClick: () => handleSaveToPlaylist(menu.video),
        },
        { separator: true as const },
        {
          icon: (
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5Zm0 12.5c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5Zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3Z" />
              <line x1="3" y1="21" x2="21" y2="3" stroke="currentColor" strokeWidth="2" />
            </svg>
          ),
          label: 'Masquer la video',
          onClick: () => handleHide(menu.video),
        },
      ]
    : []

  return (
    <div className={sidebarOpen ? styles.containerWithMenu : styles.container}>
      {isLoading && <div className={styles.loading}>Chargement...</div>}
      {isError && <div className={styles.error}>Erreur de chargement du feed.</div>}
      {data?.videos.length === 0 && <EmptyState />}
      {data && data.videos.length > 0 && (
        <>
          <FeedGrid
            videos={data.videos}
            activeVideoId={menu?.video.id ?? null}
            onPlay={handlePlay}
            onHide={handleHide}
            onWatchLater={handleWatchLater}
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
          onClose={() => setSaveToPlaylistVideo(null)}
        />
      )}
    </div>
  )
}
