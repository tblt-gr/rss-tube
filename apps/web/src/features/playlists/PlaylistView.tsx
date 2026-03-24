import { useCallback, useState } from 'react'
import { useParams } from 'react-router-dom'
import type { Video } from '@shared/schemas/video.schema'
import { usePlaylist, useRemoveVideoFromPlaylist } from '@/api/playlists'
import { usePlayerStore } from '@/stores/playerStore'
import { ContextMenu, type ContextMenuEntry } from '@/components/ContextMenu'
import { AddExternalVideoDialog } from './AddExternalVideoDialog'
import { PlaylistSelectorDialog } from './PlaylistSelectorDialog'
import styles from './PlaylistView.module.css'

interface MenuState {
  video: Video
  anchor: HTMLElement
}

interface PlaylistViewProps {
  sidebarOpen?: boolean
}

export function PlaylistView({ sidebarOpen = true }: PlaylistViewProps) {
  const { id } = useParams<{ id: string }>()
  const playlistId = id ? Number(id) : null
  const { data: playlist, isLoading, isError } = usePlaylist(playlistId)
  const { mutate: removeVideo } = useRemoveVideoFromPlaylist()
  const play = usePlayerStore((s) => s.play)
  const [menu, setMenu] = useState<MenuState | null>(null)
  const [showAddExternal, setShowAddExternal] = useState(false)
  const [saveToPlaylistVideo, setSaveToPlaylistVideo] = useState<Video | null>(null)

  const handlePlay = useCallback(
    (video: Video) => play(video),
    [play],
  )

  const handleContextMenu = useCallback((video: Video, anchor: HTMLElement) => {
    setMenu({ video, anchor })
  }, [])

  const handleRemove = useCallback(
    (video: Video) => {
      if (playlistId === null) return
      removeVideo({ playlistId, videoId: video.id })
    },
    [playlistId, removeVideo],
  )

  const menuItems: ContextMenuEntry[] = menu
    ? [
        {
          icon: (
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M14 10H2v2h12v-2Zm0-4H2v2h12V6Zm4 8v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4ZM2 16h8v-2H2v2Z" />
            </svg>
          ),
          label: 'Enregistrer dans une playlist',
          onClick: () => setSaveToPlaylistVideo(menu.video),
        },
        { separator: true as const },
        {
          icon: (
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12ZM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4Z" />
            </svg>
          ),
          label: `Retirer de "${playlist?.name ?? 'la playlist'}"`,
          onClick: () => handleRemove(menu.video),
        },
      ]
    : []

  const firstThumbnail = playlist?.videos?.[0]?.video.thumbnailUrl

  return (
    <div className={sidebarOpen ? styles.container : styles.containerNoMenu}>
      {isLoading && <div className={styles.loading}>Chargement...</div>}
      {isError && <div className={styles.error}>Erreur de chargement de la playlist.</div>}

      {playlist && (
        <div className={styles.layout}>
          <div className={styles.sidePanel}>
            {firstThumbnail ? (
              <img
                className={styles.thumbnail}
                src={firstThumbnail}
                alt={`Miniature de ${playlist.name}`}
                onClick={() => {
                  if (playlist.videos.length > 0) {
                    handlePlay(playlist.videos[0].video)
                  }
                }}
              />
            ) : (
              <div className={styles.thumbnail} />
            )}
            <div className={styles.playlistTitle}>{playlist.name}</div>
            <div className={styles.playlistMeta}>
              {playlist.videoCount} video{(playlist.videoCount ?? 0) !== 1 ? 's' : ''}
            </div>
            <div className={styles.sidePanelActions}>
              <button
                className={styles.actionButton}
                onClick={() => {
                  if (playlist.videos.length > 0) {
                    handlePlay(playlist.videos[0].video)
                  }
                }}
                aria-label="Tout lire"
              >
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M8 5v14l11-7z" />
                </svg>
                Tout lire
              </button>
              <button
                className={styles.actionButton}
                onClick={() => setShowAddExternal(true)}
                aria-label="Ajouter une video"
              >
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M17,13h-4v4h-2v-4H7v-2h4V7h2v4h4V13z" />
                </svg>
                Ajouter
              </button>
            </div>
          </div>

          <div className={styles.content}>
            {playlist.videos.length === 0 && (
              <div className={styles.emptyMessage}>
                Cette playlist est vide. Ajoutez des videos pour commencer.
              </div>
            )}
            <div className={styles.videoList}>
              {playlist.videos.map((item, index) => (
                <div
                  key={item.id}
                  className={styles.videoItem}
                  onClick={() => handlePlay(item.video)}
                >
                  <span className={styles.videoIndex}>{index + 1}</span>
                  {item.video.thumbnailUrl ? (
                    <img
                      className={styles.videoThumbnail}
                      src={item.video.thumbnailUrl}
                      alt={item.video.title}
                      loading="lazy"
                    />
                  ) : (
                    <div className={styles.videoThumbnail} />
                  )}
                  <div className={styles.videoInfo}>
                    <div className={styles.videoTitle}>{item.video.title}</div>
                    <div className={styles.videoChannel}>{item.video.channelName}</div>
                  </div>
                  <div className={styles.videoActions}>
                    <button
                      className={styles.videoMenuButton}
                      aria-label={`Options pour ${item.video.title}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        handleContextMenu(item.video, e.currentTarget)
                      }}
                    >
                      <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18">
                        <path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2Zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2Zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2Z" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {menu && (
        <ContextMenu
          anchor={menu.anchor}
          items={menuItems}
          onClose={() => setMenu(null)}
        />
      )}

      {showAddExternal && playlistId !== null && playlist && (
        <AddExternalVideoDialog
          playlistId={playlistId}
          playlistName={playlist.name}
          onClose={() => setShowAddExternal(false)}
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
