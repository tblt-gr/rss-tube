import { useCallback, useState } from 'react'
import { useParams } from 'react-router-dom'
import type { Video } from '@shared/schemas/video.schema'
import { usePlaylist, usePlaylistItems } from '@/api/playlists'
import { usePlayerStore } from '@/stores/playerStore'
import { PlaylistDialog } from './PlaylistDialog'
import { DeletePlaylistDialog } from './DeletePlaylistDialog'
import styles from './PlaylistView.module.css'

interface PlaylistViewProps {
  sidebarOpen?: boolean
}

export function PlaylistView({ sidebarOpen = true }: PlaylistViewProps) {
  const { id } = useParams<{ id: string }>()
  const playlistId = Number(id)
  const { data: playlist } = usePlaylist(playlistId)
  const { data: videos = [], isLoading } = usePlaylistItems(playlistId)
  const play = usePlayerStore((s) => s.play)

  const [showRename, setShowRename] = useState(false)
  const [showDelete, setShowDelete] = useState(false)
  const [showMenu, setShowMenu] = useState(false)

  const handlePlay = useCallback(
    (video: Video) => play(video),
    [play],
  )

  if (!playlist) {
    return (
      <div className={sidebarOpen ? styles.containerWithMenu : styles.container}>
        <div className={styles.loading}>Chargement...</div>
      </div>
    )
  }

  return (
    <div className={sidebarOpen ? styles.containerWithMenu : styles.container}>
      <aside className={styles.sidePanel}>
        <div className={styles.coverWrapper}>
          {playlist.thumbnailUrl ? (
            <img
              className={styles.coverImage}
              src={playlist.thumbnailUrl}
              alt={`Couverture de ${playlist.name}`}
            />
          ) : (
            <div className={styles.coverPlaceholder}>
              <svg viewBox="0 0 24 24" fill="currentColor" width="48" height="48">
                <path d="M4 6h16v2H4V6Zm0 4h16v2H4v-2Zm0 4h10v2H4v-2Z" />
              </svg>
            </div>
          )}
        </div>
        <h1 className={styles.playlistTitle}>{playlist.name}</h1>
        <p className={styles.videoCount}>
          {playlist.videoCount} vidéo{playlist.videoCount !== 1 ? 's' : ''}
        </p>
        <div className={styles.actionBar}>
          <button
            className={styles.actionButton}
            aria-label="Lecture aléatoire"
            disabled
            title="Bientôt disponible"
          >
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M10.59 9.17L5.41 4 4 5.41l5.17 5.17 1.42-1.41ZM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5Zm.33 9.41-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13Z" />
            </svg>
          </button>
          <div className={styles.menuWrapper}>
            <button
              className={styles.actionButton}
              aria-label="Options"
              onClick={() => setShowMenu((prev) => !prev)}
            >
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2Zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2Zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2Z" />
              </svg>
            </button>
            {showMenu && (
              <div className={styles.contextMenu} role="menu">
                {!playlist.isDefault && (
                  <button
                    className={styles.contextMenuItem}
                    role="menuitem"
                    onClick={() => {
                      setShowMenu(false)
                      setShowDelete(true)
                    }}
                  >
                    <svg viewBox="0 0 24 24" fill="currentColor">
                      <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12ZM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4Z" />
                    </svg>
                    Supprimer la playlist
                  </button>
                )}
              </div>
            )}
          </div>
          <button
            className={styles.actionButton}
            aria-label="Renommer la playlist"
            onClick={() => setShowRename(true)}
          >
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25ZM20.71 7.04a1.003 1.003 0 0 0 0-1.42l-2.34-2.34a1.003 1.003 0 0 0-1.42 0l-1.83 1.83 3.75 3.75 1.84-1.82Z" />
            </svg>
          </button>
        </div>
      </aside>

      <main className={styles.content}>
        {isLoading && <div className={styles.loading}>Chargement...</div>}
        {!isLoading && videos.length === 0 && (
          <div className={styles.emptyState}>
            <svg viewBox="0 0 24 24" fill="currentColor" width="100" height="100">
              <path d="M4 6h16v2H4V6Zm0 4h16v2H4v-2Zm0 4h10v2H4v-2Z" />
            </svg>
            <p>Aucune vidéo dans cette playlist</p>
          </div>
        )}
        {videos.map((video) => (
          <button
            key={video.id}
            className={styles.videoItem}
            onClick={() => handlePlay(video)}
          >
            <span className={styles.dragHandle} aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M11 18c0 1.1-.9 2-2 2s-2-.9-2-2 .9-2 2-2 2 .9 2 2Zm-2-8c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2Zm0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2Zm6 4c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2Zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2Zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2Z" />
              </svg>
            </span>
            <span className={styles.thumbnail}>
              {video.thumbnailUrl ? (
                <img src={video.thumbnailUrl} alt="" />
              ) : (
                <span className={styles.thumbnailPlaceholder} />
              )}
            </span>
            <span className={styles.videoInfo}>
              <span className={styles.videoTitle}>{video.title}</span>
              <span className={styles.channelName}>{video.channelName}</span>
            </span>
          </button>
        ))}
      </main>

      {showRename && (
        <PlaylistDialog
          playlist={{ id: playlist.id, name: playlist.name }}
          onClose={() => setShowRename(false)}
        />
      )}
      {showDelete && (
        <DeletePlaylistDialog
          playlist={{ id: playlist.id, name: playlist.name }}
          onClose={() => setShowDelete(false)}
        />
      )}
    </div>
  )
}
