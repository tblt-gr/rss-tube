import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { highlightText } from '@/lib/highlight-text'
import { useSearchStore } from '@/stores/search-store'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import {
  useMoveVideoInPlaylist,
  usePlaylist,
  useRemoveVideoFromPlaylist,
  useReorderPlaylistVideos,
  useResetPlaylistThumbnail,
  useSetPlaylistThumbnail,
} from '@/api/playlists'
import { usePlayerStore } from '@/stores/player-store'
import { useToastStore } from '@/stores/toast-store'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { Icon } from '@/components/ui/icon/Icon'
import { PlaylistDialog } from './dialogs/PlaylistDialog'
import { DeletePlaylistDialog } from './dialogs/DeletePlaylistDialog'
import { AddExternalVideoDialog } from './dialogs/AddExternalVideoDialog'
import { PlaylistSelectorDialog } from './dialogs/PlaylistSelectorDialog'
import { useDebounce } from '@/hooks/use-debounce'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check'
import { SubscribeConfirmDialog } from '@/components/ui/subscribe-confirm-dialog/SubscribeConfirmDialog'
import { getPlaylistDisplayName } from '@/lib/playlist-display-name.js'
import { IconButton } from '@/components/ui/icon-button/IconButton.js'
import { PlaylistViewSkeleton } from '@/components/skeleton/playlist/PlaylistViewSkeleton.js'
import { NowPlayingOverlay } from '@/features/player/now-playing-overlay/NowPlayingOverlay'
import { useClickOutside } from '@/hooks/use-click-outside'
import { getDropIndex, shouldDropAfter } from '@/lib/drag-utils'
import { ChannelNameLink } from '@/components/ui/channel-name-link/ChannelNameLink'
import { useSetSearchPlaceholder } from '@/hooks/use-search-placeholder'
import { formatRelativeDate } from '@/lib/relative-date.js'
import { formatViewCount } from '@/lib/format-view-count.js'
import { joinMetadata, METADATA_SEPARATOR } from '@/lib/metadata.js'
import styles from './PlaylistView.module.css'

type SortOrder =
  | 'position'
  | 'dateAddedNewest'
  | 'dateAddedOldest'
  | 'publishedNewest'
  | 'publishedOldest'

interface MenuState {
  video: Video
  anchor: HTMLElement
}

interface PlaylistViewProps {
  sidebarOpen?: boolean
}

export function PlaylistView({ sidebarOpen = true }: PlaylistViewProps) {
  const { t } = useTranslation()
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const { navigateToChannel, pendingChannel, clearPendingChannel } =
    useChannelNavigateWithSubscribeCheck()
  const { data: playlist, isLoading, error } = usePlaylist(slug ?? null)
  const { mutate: removeVideo } = useRemoveVideoFromPlaylist()
  const { mutate: moveVideo } = useMoveVideoInPlaylist()
  const { mutate: setThumbnail } = useSetPlaylistThumbnail()
  const { mutate: resetThumbnail } = useResetPlaylistThumbnail()
  const { mutate: reorderVideos } = useReorderPlaylistVideos()
  const play = usePlayerStore((s) => s.play)
  const addToQueue = usePlayerStore((s) => s.addToQueue)
  const setQueue = usePlayerStore((s) => s.setQueue)
  const currentVideoId = usePlayerStore((s) => s.currentVideo?.id)
  const storeIsPlaying = usePlayerStore((s) => s.isPlaying)
  const togglePlayback = usePlayerStore((s) => s.togglePlayback)
  const push = useToastStore((s) => s.push)
  const [menu, setMenu] = useState<MenuState | null>(null)
  const [showAddExternal, setShowAddExternal] = useState(false)
  const [showMenu, setShowMenu] = useState(false)
  const [showSortMenu, setShowSortMenu] = useState(false)
  const [sortOrder, setSortOrder] = useState<SortOrder>('position')
  const [showRename, setShowRename] = useState(false)
  const [showDelete, setShowDelete] = useState(false)
  const [saveToPlaylistVideo, setSaveToPlaylistVideo] = useState<Video | null>(null)
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null)
  const [justDroppedIndex, setJustDroppedIndex] = useState<number | null>(null)
  const [dropIndicator, setDropIndicator] = useState<{
    index: number
    position: 'before' | 'after'
  } | null>(null)
  const [pendingFocusVideoId, setPendingFocusVideoId] = useState<number | null>(null)
  const handleRefs = useRef<Record<number, HTMLButtonElement | null>>({})
  const searchQuery = useSearchStore((s) => s.searchQuery)
  const debouncedPlaylistSearch = useDebounce(searchQuery, 200)
  const menuWrapperRef = useRef<HTMLDivElement>(null)
  const sortMenuWrapperRef = useRef<HTMLDivElement>(null)

  const isWatchLater = playlist?.type === 'WATCH_LATER'
  const isLikes = playlist?.type === 'LIKES'
  const isProtected = isWatchLater || isLikes
  const displayName = playlist ? getPlaylistDisplayName(playlist, t) : ''
  useSetSearchPlaceholder(
    displayName ? t('playlistView.searchPlaceholder', { name: displayName }) : undefined,
  )

  const canDrag = sortOrder === 'position' && !debouncedPlaylistSearch.trim()

  useClickOutside(menuWrapperRef, showMenu, () => setShowMenu(false))
  useClickOutside(sortMenuWrapperRef, showSortMenu, () => setShowSortMenu(false))

  useEffect(() => {
    if (pendingFocusVideoId == null) return
    handleRefs.current[pendingFocusVideoId]?.focus()
    setPendingFocusVideoId(null)
  }, [pendingFocusVideoId, playlist])

  useEffect(() => {
    if (!error) return
    push(t('playlistView.loadError'), 'error')
  }, [error, push, t])

  useEffect(() => {
    if (!showSortMenu) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowSortMenu(false)
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [showSortMenu])

  const handleContextMenu = useCallback((video: Video, anchor: HTMLElement) => {
    setMenu({ video, anchor })
  }, [])

  const sortedVideos = useMemo(() => {
    if (!playlist) return []
    const videos = [...playlist.videos]
    switch (sortOrder) {
      case 'position':
        return videos.sort((a, b) => b.position - a.position)
      case 'dateAddedNewest':
        return videos.sort((a, b) => new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime())
      case 'dateAddedOldest':
        return videos.sort((a, b) => new Date(a.addedAt).getTime() - new Date(b.addedAt).getTime())
      case 'publishedNewest':
        return videos.sort(
          (a, b) =>
            new Date(b.video.publishedAt).getTime() - new Date(a.video.publishedAt).getTime(),
        )
      case 'publishedOldest':
        return videos.sort(
          (a, b) =>
            new Date(a.video.publishedAt).getTime() - new Date(b.video.publishedAt).getTime(),
        )
    }
  }, [playlist, sortOrder])

  const filteredVideos = useMemo(() => {
    if (!debouncedPlaylistSearch.trim()) return sortedVideos
    const q = debouncedPlaylistSearch.toLowerCase()
    return sortedVideos.filter(
      (item) =>
        item.video.title.toLowerCase().includes(q) ||
        (item.video.description ?? '').toLowerCase().includes(q),
    )
  }, [sortedVideos, debouncedPlaylistSearch])

  const handlePlay = useCallback(
    (video: Video) => {
      if (currentVideoId === video.id) {
        togglePlayback()
        return
      }
      const videos = sortedVideos.map((item) => item.video)
      setQueue(videos)
      play(video)
    },
    [currentVideoId, togglePlayback, sortedVideos, setQueue, play],
  )

  const getPlayButtonLabel = useCallback(
    (video: Video) => {
      if (currentVideoId !== video.id) {
        return t('playlistView.playVideoAriaLabel', { title: video.title })
      }

      return storeIsPlaying
        ? t('player.pauseVideo', { title: video.title })
        : t('player.resumeVideo', { title: video.title })
    },
    [currentVideoId, storeIsPlaying, t],
  )

  const handleReorder = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (!slug) return
      const items = [...filteredVideos]
      const [moved] = items.splice(fromIndex, 1)
      items.splice(toIndex, 0, moved)
      const focusVideoId = moved.video.id
      reorderVideos(
        { playlistSlug: slug, videoIds: items.map((item) => item.video.id).reverse() },
        { onError: () => push(t('common.error'), 'error') },
      )
      setPendingFocusVideoId(focusVideoId)
    },
    [slug, filteredVideos, reorderVideos, push, t],
  )

  const handleRemove = useCallback(
    (video: Video) => {
      if (!slug) return
      removeVideo(
        { playlistSlug: slug, videoId: video.id },
        {
          onSuccess: () => push(t('toast.removedFromPlaylist', { name: displayName })),
        },
      )
    },
    [slug, removeVideo, push, t, displayName],
  )

  const menuItems: ContextMenuEntry[] = useMemo(
    () =>
      menu
        ? [
            {
              icon: <Icon name="queue-add" aria-hidden />,
              label: t('playlistView.contextMenu.addToQueue'),
              onClick: () => {
                addToQueue(menu.video)
                push(t('toast.addedToQueue'))
              },
            },
            {
              icon: <Icon name="save-to-playlist" aria-hidden />,
              label: t('playlistView.contextMenu.saveToPlaylist'),
              onClick: () => setSaveToPlaylistVideo(menu.video),
            },
            ...(slug !== undefined
              ? [
                  { separator: true as const },
                  {
                    icon: <Icon name="delete" aria-hidden />,
                    label: t('playlistView.contextMenu.removeFromPlaylist', {
                      name: displayName,
                    }),
                    onClick: () => handleRemove(menu.video),
                  },
                  ...(playlist && playlist.videos.length > 1
                    ? [
                        { separator: true as const },
                        {
                          icon: <Icon name="move-first" aria-hidden />,
                          label: t('playlistView.contextMenu.moveToFirst'),
                          onClick: () =>
                            moveVideo(
                              { playlistSlug: slug, videoId: menu.video.id, direction: 'last' },
                              {
                                onSuccess: () => push(t('toast.movedToFirst')),
                                onError: () => push(t('common.error'), 'error'),
                              },
                            ),
                        },
                        {
                          icon: <Icon name="move-last" aria-hidden />,
                          label: t('playlistView.contextMenu.moveToLast'),
                          onClick: () =>
                            moveVideo(
                              { playlistSlug: slug, videoId: menu.video.id, direction: 'first' },
                              {
                                onSuccess: () => push(t('toast.movedToLast')),
                                onError: () => push(t('common.error'), 'error'),
                              },
                            ),
                        },
                      ]
                    : []),
                  {
                    icon: <Icon name="image" aria-hidden />,
                    label: t('playlistView.contextMenu.setAsThumbnail'),
                    onClick: () =>
                      setThumbnail(
                        { playlistSlug: slug, videoId: menu.video.id },
                        {
                          onSuccess: () => push(t('toast.thumbnailSet')),
                          onError: () => push(t('common.error'), 'error'),
                        },
                      ),
                  },
                ]
              : []),
          ]
        : [],
    [
      menu,
      slug,
      playlist,
      moveVideo,
      setThumbnail,
      removeVideo,
      handleRemove,
      push,
      t,
      setSaveToPlaylistVideo,
      addToQueue,
    ],
  )

  const firstThumbnail = playlist?.thumbnailUrl ?? sortedVideos[0]?.video.thumbnailUrl

  return (
    <div className={sidebarOpen ? styles.container : styles.containerNoMenu}>
      {(isLoading || error) && <PlaylistViewSkeleton />}

      {!error && playlist && (
        <div className={styles.layout}>
          <div className={styles.sidePanel}>
            {firstThumbnail ? (
              <button
                className={styles.thumbnailButton}
                onClick={() => {
                  if (sortedVideos.length === 0) return
                  const videos = sortedVideos.map((item) => item.video)
                  setQueue(videos)
                  play(videos[0])
                }}
              >
                <img
                  className={styles.thumbnail}
                  src={firstThumbnail}
                  alt={t('playlistView.thumbnailAlt', { name: displayName })}
                />
              </button>
            ) : (
              <div className={styles.thumbnail} />
            )}
            <div className={styles.playlistTitle}>{displayName}</div>
            <div className={styles.playlistMeta}>
              {t('playlistView.videoCount', { count: playlist.videoCount ?? 0 })}
            </div>
            <div className={styles.sidePanelActions}>
              <button
                className={styles.actionButton}
                onClick={() => {
                  if (sortedVideos.length === 0) return
                  const videos = sortedVideos.map((item) => item.video)
                  setQueue(videos)
                  play(videos[0])
                }}
                aria-label={t('playlistView.playAllAriaLabel')}
              >
                <Icon name="play" aria-hidden />
                {t('playlistView.playAllText')}
              </button>
              <IconButton
                className={styles.iconButton}
                label={t('playlistView.shuffleAriaLabel')}
                onClick={() => {
                  if (sortedVideos.length === 0) return
                  const shuffled = [...sortedVideos].sort(() => Math.random() - 0.5)
                  const videos = shuffled.map((item) => item.video)
                  setQueue(videos)
                  play(videos[0])
                }}
                icon="shuffle"
              />
              <div className={styles.menuWrapper} ref={menuWrapperRef}>
                <IconButton
                  className={styles.iconButton}
                  label={t('playlistView.optionsAriaLabel')}
                  onClick={() => setShowMenu((prev) => !prev)}
                  aria-expanded={showMenu}
                  aria-haspopup="menu"
                  icon="more-horiz"
                />
                {showMenu && (
                  <div className={styles.contextMenu} role="menu">
                    {playlist.thumbnailUrl && (
                      <button
                        className={styles.contextMenuItem}
                        role="menuitem"
                        onClick={() => {
                          setShowMenu(false)
                          resetThumbnail(
                            { playlistSlug: slug! },
                            {
                              onSuccess: () => push(t('toast.thumbnailReset')),
                              onError: () => push(t('common.error'), 'error'),
                            },
                          )
                        }}
                      >
                        <Icon name="image" aria-hidden />
                        {t('playlistView.resetThumbnail')}
                      </button>
                    )}
                    <button
                      className={styles.contextMenuItem}
                      role="menuitem"
                      onClick={() => {
                        setShowMenu(false)
                        setShowAddExternal(true)
                      }}
                    >
                      <Icon name="add" aria-hidden />
                      {t('playlistView.addVideoMenuItem')}
                    </button>
                    {!isProtected && (
                      <button
                        className={styles.contextMenuItem}
                        role="menuitem"
                        onClick={() => {
                          setShowMenu(false)
                          setShowDelete(true)
                        }}
                      >
                        <Icon name="delete" aria-hidden />
                        {t('playlistView.deletePlaylistMenuItem')}
                      </button>
                    )}
                  </div>
                )}
              </div>
              {!isProtected && (
                <IconButton
                  className={styles.iconButton}
                  label={t('playlistView.renameAriaLabel')}
                  onClick={() => setShowRename(true)}
                  icon="edit"
                />
              )}
            </div>
          </div>

          <div className={styles.content}>
            <div className={styles.sortBar}>
              <div className={styles.menuWrapper} ref={sortMenuWrapperRef}>
                <button
                  className={styles.actionButton}
                  onClick={() => setShowSortMenu((prev) => !prev)}
                  aria-expanded={showSortMenu}
                  aria-haspopup="menu"
                >
                  <Icon name="sort" aria-hidden />
                  {t('playlistView.sortAriaLabel')}
                </button>
                {showSortMenu && (
                  <div
                    className={styles.contextMenu}
                    role="menu"
                    aria-label={t('playlistView.sortAriaLabel')}
                  >
                    {(
                      [
                        'position',
                        'dateAddedNewest',
                        'dateAddedOldest',
                        'publishedNewest',
                        'publishedOldest',
                      ] as const
                    ).map((option) => (
                      <button
                        key={option}
                        className={styles.contextMenuItem}
                        role="menuitemradio"
                        aria-checked={sortOrder === option}
                        onClick={() => {
                          setSortOrder(option)
                          setShowSortMenu(false)
                        }}
                      >
                        {t(`playlistView.sort.${option}`)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            {playlist.videos.length === 0 && (
              <div className={styles.emptyMessage}>{t('playlistView.emptyPlaylist')}</div>
            )}
            {filteredVideos.length === 0 && debouncedPlaylistSearch.trim() && (
              <div className={styles.emptyMessage} aria-live="polite">
                {t('search.noResults')}
              </div>
            )}
            <div className={styles.videoList}>
              {filteredVideos.map((item, index) => (
                <div
                  key={item.id}
                  className={[
                    styles.videoItem,
                    canDrag ? styles.videoItemDraggable : '',
                    draggingIndex === index ? styles.videoItemDragging : '',
                    justDroppedIndex === index ? styles.videoItemDropped : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  data-drop-position={
                    dropIndicator?.index === index ? dropIndicator.position : undefined
                  }
                  draggable={canDrag}
                  onDragStart={
                    canDrag
                      ? (e) => {
                          if (e.dataTransfer) {
                            e.dataTransfer.effectAllowed = 'move'
                            e.dataTransfer.setData('text/plain', String(index))
                          }
                          setDraggingIndex(index)
                        }
                      : undefined
                  }
                  onDragEnd={
                    canDrag
                      ? () => {
                          setJustDroppedIndex(index)
                          setDraggingIndex(null)
                          setDropIndicator(null)
                          setTimeout(() => setJustDroppedIndex(null), 300)
                        }
                      : undefined
                  }
                  onDragOver={
                    canDrag
                      ? (e) => {
                          e.preventDefault()
                          if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'
                          if (draggingIndex == null || draggingIndex === index) return
                          const placeAfter = shouldDropAfter(
                            draggingIndex,
                            index,
                            e.currentTarget.getBoundingClientRect(),
                            e.clientY,
                          )
                          setDropIndicator({ index, position: placeAfter ? 'after' : 'before' })
                        }
                      : undefined
                  }
                  onDragLeave={
                    canDrag
                      ? () => {
                          setDropIndicator((current) => (current?.index === index ? null : current))
                        }
                      : undefined
                  }
                  onDrop={
                    canDrag
                      ? (e) => {
                          e.preventDefault()
                          if (draggingIndex == null) return
                          const placeAfter = shouldDropAfter(
                            draggingIndex,
                            index,
                            e.currentTarget.getBoundingClientRect(),
                            e.clientY,
                          )
                          handleReorder(
                            draggingIndex,
                            getDropIndex(draggingIndex, index, placeAfter),
                          )
                          setDraggingIndex(null)
                          setDropIndicator(null)
                        }
                      : undefined
                  }
                >
                  <div className={styles.positionCell}>
                    <span className={styles.positionNumber} aria-hidden="true">
                      {index + 1}
                    </span>
                    {canDrag && (
                      <button
                        ref={(node) => {
                          handleRefs.current[item.video.id] = node
                        }}
                        type="button"
                        className={styles.dragHandle}
                        aria-label={t('playlistView.reorderVideo', {
                          title: item.video.title,
                          current: index + 1,
                          total: filteredVideos.length,
                        })}
                        title={t('playlistView.reorderVideoHint')}
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => {
                          if (e.key === 'ArrowUp' && index > 0) {
                            e.preventDefault()
                            handleReorder(index, index - 1)
                          }
                          if (e.key === 'ArrowDown' && index < filteredVideos.length - 1) {
                            e.preventDefault()
                            handleReorder(index, index + 1)
                          }
                        }}
                      >
                        <Icon name="drag-handle" aria-hidden />
                      </button>
                    )}
                  </div>
                  <button
                    className={styles.videoThumbnailButton}
                    onClick={() => handlePlay(item.video)}
                    aria-label={getPlayButtonLabel(item.video)}
                  >
                    <span className={styles.videoThumbnailWrapper}>
                      {item.video.thumbnailUrl ? (
                        <img
                          className={styles.videoThumbnail}
                          src={item.video.thumbnailUrl}
                          alt={item.video.title}
                          loading="lazy"
                        />
                      ) : (
                        <span className={styles.videoThumbnail} />
                      )}
                      {currentVideoId === item.video.id && (
                        <NowPlayingOverlay isPlaying={storeIsPlaying} />
                      )}
                      {item.video.savedPosition != null &&
                        item.video.savedPosition > 0 &&
                        item.video.duration != null && (
                          <div
                            className={styles.progressBar}
                            role="progressbar"
                            aria-valuenow={item.video.savedPosition}
                            aria-valuemin={0}
                            aria-valuemax={item.video.duration}
                            aria-label={t('videoCard.watchProgress')}
                          >
                            <div
                              className={styles.progressFill}
                              style={{
                                width: `${Math.min(100, (item.video.savedPosition / item.video.duration) * 100)}%`,
                              }}
                            />
                          </div>
                        )}
                    </span>
                  </button>
                  <div className={styles.videoInfo}>
                    <button
                      type="button"
                      className={styles.videoTitleButton}
                      onClick={() => handlePlay(item.video)}
                    >
                      <span className={styles.videoTitle}>
                        {debouncedPlaylistSearch
                          ? highlightText(item.video.title, debouncedPlaylistSearch).map(
                              (seg, i) =>
                                seg.highlight ? <mark key={i}>{seg.text}</mark> : seg.text,
                            )
                          : item.video.title}
                      </span>
                    </button>
                    <ChannelNameLink
                      channelName={item.video.channelName}
                      channelYoutubeId={item.video.channelYoutubeId}
                      channelYoutubeUrl={item.video.channelYoutubeUrl}
                      onNavigate={navigateToChannel}
                      stopPropagation
                      className={styles.videoChannel}
                    />
                    <span className={styles.videoMeta}>
                      {` ${METADATA_SEPARATOR} ${joinMetadata([
                        item.video.viewCount != null
                          ? formatViewCount(item.video.viewCount, t)
                          : null,
                        formatRelativeDate(item.video.publishedAt, t),
                      ])}`}
                    </span>
                  </div>
                  <div className={styles.videoActions}>
                    <IconButton
                      className={styles.videoMenuButton}
                      label={t('playlistView.videoOptionsAriaLabel', {
                        title: item.video.title,
                      })}
                      onClick={(e) => {
                        handleContextMenu(item.video, e.currentTarget)
                      }}
                      icon="more-vert"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {menu && <ContextMenu anchor={menu.anchor} items={menuItems} onClose={() => setMenu(null)} />}

      {showAddExternal && slug && playlist && (
        <AddExternalVideoDialog
          playlistSlug={slug}
          playlistName={displayName}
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
          playlist={{ slug: playlist.slug, name: displayName }}
          onClose={() => {
            setShowRename(false)
          }}
          onRenameSuccess={(newSlug) => {
            navigate(`/playlists/${newSlug}`, { replace: true })
          }}
        />
      )}
      {showDelete && playlist && (
        <DeletePlaylistDialog
          playlist={{ slug: playlist.slug, name: displayName }}
          onClose={() => setShowDelete(false)}
        />
      )}

      {pendingChannel && (
        <SubscribeConfirmDialog
          channelName={pendingChannel.name}
          channelYoutubeId={pendingChannel.youtubeId}
          onClose={clearPendingChannel}
        />
      )}
    </div>
  )
}
