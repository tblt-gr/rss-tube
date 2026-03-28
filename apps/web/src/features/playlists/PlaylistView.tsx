import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { usePlaylist, useRemoveVideoFromPlaylist } from '@/api/playlists'
import { usePlayerStore } from '@/stores/playerStore'
import { useToastStore } from '@/stores/toast.store'
import { ContextMenu, type ContextMenuEntry } from '@/components/ContextMenu'
import { PlaylistDialog } from '../playlist/PlaylistDialog'
import { DeletePlaylistDialog } from '../playlist/DeletePlaylistDialog'
import { AddExternalVideoDialog } from './AddExternalVideoDialog'
import { PlaylistSelectorDialog } from './PlaylistSelectorDialog'
import styles from './PlaylistView.module.css'

const WATCH_LATER_NAME = 'À regarder plus tard'

interface MenuState {
  video: Video
  anchor: HTMLElement
}

interface PlaylistViewProps {
  sidebarOpen?: boolean
}

export function PlaylistView({ sidebarOpen = true }: PlaylistViewProps) {
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const playlistId = id ? Number(id) : null
  const { data: playlist, isLoading, isError } = usePlaylist(playlistId)
  const { mutate: removeVideo } = useRemoveVideoFromPlaylist()
  const play = usePlayerStore((s) => s.play)
  const push = useToastStore((s) => s.push)
  const [menu, setMenu] = useState<MenuState | null>(null)
  const [showAddExternal, setShowAddExternal] = useState(false)
  const [showMenu, setShowMenu] = useState(false)
  const [showRename, setShowRename] = useState(false)
  const [showDelete, setShowDelete] = useState(false)
  const [saveToPlaylistVideo, setSaveToPlaylistVideo] = useState<Video | null>(null)
  const menuWrapperRef = useRef<HTMLDivElement>(null)

  const isWatchLater = playlist?.name === WATCH_LATER_NAME

  useEffect(() => {
    if (!showMenu) return
    const handleClickOutside = (e: MouseEvent) => {
      if (menuWrapperRef.current && !menuWrapperRef.current.contains(e.target as Node)) {
        setShowMenu(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [showMenu])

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
      removeVideo(
        { playlistId, videoId: video.id },
        {
          onSuccess: () =>
            push(t('toast.removedFromPlaylist', { name: playlist?.name ?? '' })),
        },
      )
    },
    [playlistId, removeVideo, push, t, playlist?.name],
  )

  const menuItems: ContextMenuEntry[] = menu
    ? [
        {
          icon: (
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M14 10H2v2h12v-2Zm0-4H2v2h12V6Zm4 8v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4ZM2 16h8v-2H2v2Z" />
            </svg>
          ),
          label: t('playlistView.contextMenu.saveToPlaylist'),
          onClick: () => setSaveToPlaylistVideo(menu.video),
        },
        { separator: true as const },
        {
          icon: (
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12ZM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4Z" />
            </svg>
          ),
          label: t('playlistView.contextMenu.removeFromPlaylist', {
            name: playlist?.name ?? 'la playlist',
          }),
          onClick: () => handleRemove(menu.video),
        },
      ]
    : []

  const firstThumbnail = playlist?.videos?.[0]?.video.thumbnailUrl

  return (
    <div className={sidebarOpen ? styles.container : styles.containerNoMenu}>
      {isLoading && <div className={styles.loading}>{t('playlistView.loading')}</div>}
      {isError && <div className={styles.error}>{t('playlistView.error')}</div>}

      {playlist && (
        <div className={styles.layout}>
          <div className={styles.sidePanel}>
            {firstThumbnail ? (
              <img
                className={styles.thumbnail}
                src={firstThumbnail}
                alt={t('playlistView.thumbnailAlt', { name: playlist.name })}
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
              {t('playlistView.videoCount', { count: playlist.videoCount ?? 0 })}
            </div>
            <div className={styles.sidePanelActions}>
              <button
                className={styles.actionButton}
                onClick={() => {
                  if (playlist.videos.length > 0) {
                    handlePlay(playlist.videos[0].video)
                  }
                }}
                aria-label={t('playlistView.playAllAriaLabel')}
              >
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M8 5v14l11-7z" />
                </svg>
                {t('playlistView.playAllText')}
              </button>
              <button
                className={styles.iconButton}
                aria-label={t('playlistView.shuffleAriaLabel')}
                disabled
                title={t('playlistView.shuffleComingSoon')}
              >
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M10.59 9.17L5.41 4 4 5.41l5.17 5.17 1.42-1.41ZM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5Zm.33 9.41-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13Z" />
                </svg>
              </button>
              <div className={styles.menuWrapper} ref={menuWrapperRef}>
                <button
                  className={styles.iconButton}
                  aria-label={t('playlistView.optionsAriaLabel')}
                  onClick={() => setShowMenu((prev) => !prev)}
                  aria-expanded={showMenu}
                  aria-haspopup="menu"
                >
                  <svg viewBox="0 0 24 24" fill="currentColor">
                    <path d="M6 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2Zm12 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2Zm-6 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2Z" />
                  </svg>
                </button>
                {showMenu && (
                  <div className={styles.contextMenu} role="menu">
                    <button
                      className={styles.contextMenuItem}
                      role="menuitem"
                      onClick={() => {
                        setShowMenu(false)
                        setShowAddExternal(true)
                      }}
                    >
                      <svg viewBox="0 0 24 24" fill="currentColor">
                        <path d="M17,13h-4v4h-2v-4H7v-2h4V7h2v4h4V13z" />
                      </svg>
                      {t('playlistView.addVideoMenuItem')}
                    </button>
                    {!isWatchLater && (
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
                        {t('playlistView.deletePlaylistMenuItem')}
                      </button>
                    )}
                  </div>
                )}
              </div>
              <button
                className={styles.iconButton}
                aria-label={t('playlistView.renameAriaLabel')}
                onClick={() => setShowRename(true)}
              >
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25ZM20.71 7.04a1.003 1.003 0 0 0 0-1.42l-2.34-2.34a1.003 1.003 0 0 0-1.42 0l-1.83 1.83 3.75 3.75 1.84-1.82Z" />
                </svg>
              </button>
            </div>
          </div>

          <div className={styles.content}>
            {playlist.videos.length === 0 && (
              <div className={styles.emptyMessage}>
                {t('playlistView.emptyPlaylist')}
              </div>
            )}
            <div className={styles.videoList}>
              {playlist.videos.map((item, index) => (
                <div key={item.id} className={styles.videoItem}>
                  <button
                    className={styles.videoPlayButton}
                    onClick={() => handlePlay(item.video)}
                    aria-label={t('playlistView.playVideoAriaLabel', { title: item.video.title })}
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
                      {item.video.channelYoutubeUrl ? (
                        <a
                          className={styles.videoChannel}
                          href={item.video.channelYoutubeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {item.video.channelName}
                        </a>
                      ) : (
                        <span className={styles.videoChannel}>{item.video.channelName}</span>
                      )}
                    </div>
                  </button>
                  <div className={styles.videoActions}>
                    <button
                      className={styles.videoMenuButton}
                      aria-label={t('playlistView.videoOptionsAriaLabel', {
                        title: item.video.title,
                      })}
                      onClick={(e) => {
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
          videoThumbnailUrl={saveToPlaylistVideo.thumbnailUrl ?? undefined}
          onClose={() => setSaveToPlaylistVideo(null)}
        />
      )}

      {showRename && playlist && (
        <PlaylistDialog
          playlist={{ id: playlist.id, name: playlist.name }}
          onClose={() => setShowRename(false)}
        />
      )}
      {showDelete && playlist && (
        <DeletePlaylistDialog
          playlist={{ id: playlist.id, name: playlist.name }}
          onClose={() => setShowDelete(false)}
        />
      )}
    </div>
  )
}
