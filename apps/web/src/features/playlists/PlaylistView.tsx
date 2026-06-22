import * as React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { highlightText } from '@/lib/highlight-text'
import { useSearchStore } from '@/stores/search-store'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import type { Video } from '@shared/schemas/video.schema'
import {
  playlistDetailQueryOptions,
  useAddVideoToPlaylist,
  useInfinitePlaylist,
  useMoveVideoInPlaylist,
  usePlaylistVideoIds,
  useRemoveVideoFromPlaylist,
  useReorderPlaylistVideos,
  useResetPlaylistThumbnail,
  useSetPlaylistThumbnail,
} from '@/api/playlists'
import { usePlayerStore } from '@/stores/player-store'
import { HIDE_TOAST_DURATION, useToastStore } from '@/stores/toast-store'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { createVideoContextMenuItems } from '@/components/ui/context-menu/video-context-menu'
import { Icon } from '@/components/ui/icon/Icon'
import { DropdownSelect } from '@/components/ui/dropdown-select/DropdownSelect'
import { PlaylistDialog } from './dialogs/PlaylistDialog'
import { DeletePlaylistDialog } from './dialogs/DeletePlaylistDialog'
import { AddExternalVideoDialog } from './dialogs/AddExternalVideoDialog'
import { useDebounce } from '@/hooks/use-debounce'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { useInfiniteScroll } from '@/hooks/use-infinite-scroll'
import { SubscribeConfirmDialog } from '@/features/player/subscribe-confirm-dialog/SubscribeConfirmDialog'
import { getPlaylistDisplayName } from '@/lib/playlist-display-name'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { Button } from '@/components/ui/button/Button'
import { PlaylistViewSkeleton } from '@/components/skeleton/playlist/PlaylistViewSkeleton'
import { NowPlayingOverlay } from '@/features/player/now-playing-overlay/NowPlayingOverlay'
import {
  cleanupDragPreviewImage,
  getDragSourceNumber,
  getDropIndex,
  getPreviewShift,
  REORDER_PREVIEW_DELAY_MS,
  setDragPreviewImage,
  shouldDropAfter,
} from '@/lib/drag-utils'
import { useSetSearchPlaceholder } from '@/hooks/use-search-placeholder'
import { usePlaylistSelectorDialog } from '@/hooks/use-playlist-selector-dialog'
import { useDominantColor } from '@/hooks/use-dominant-color'
import { formatRelativeDate } from '@/lib/relative-date'
import { VideoListItem } from '@/components/ui/video-list-item/VideoListItem'
import { EmptyState } from '@/components/ui/empty-state/EmptyState'
import styles from './PlaylistView.module.css'

type SortOrder =
  | 'position'
  | 'dateAddedNewest'
  | 'dateAddedOldest'
  | 'publishedNewest'
  | 'publishedOldest'

interface PlaylistViewProps {
  sidebarOpen?: boolean
}

export function PlaylistView({ sidebarOpen = true }: PlaylistViewProps) {
  const { t } = useTranslation()
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { navigateToChannel, pendingChannel, clearPendingChannel } =
    useChannelNavigateWithSubscribeCheck()
  const { mutate: removeVideo } = useRemoveVideoFromPlaylist()
  const { mutate: addVideo } = useAddVideoToPlaylist()
  const { mutate: moveVideo } = useMoveVideoInPlaylist()
  const { mutate: setThumbnail } = useSetPlaylistThumbnail()
  const { mutate: resetThumbnail } = useResetPlaylistThumbnail()
  const { mutate: reorderVideos } = useReorderPlaylistVideos()
  const play = usePlayerStore((s) => s.play)
  const addToQueue = usePlayerStore((s) => s.addToQueue)
  const setQueue = usePlayerStore((s) => s.setQueue)
  const currentVideoId = usePlayerStore((s) => s.currentVideo?.id)
  const playerState = usePlayerStore((s) => s.playerState)
  const storeIsPlaying = usePlayerStore((s) => s.isPlaying)
  const togglePlayback = usePlayerStore((s) => s.togglePlayback)
  const push = useToastStore((s) => s.push)
  const menu = useContextMenuState<Video>()
  const [showAddExternal, setShowAddExternal] = useState(false)
  const [playlistMenuAnchor, setPlaylistMenuAnchor] = useState<HTMLElement | null>(null)
  const [sortOrder, setSortOrder] = useState<SortOrder>('dateAddedNewest')
  const [showRename, setShowRename] = useState(false)
  const [showDelete, setShowDelete] = useState(false)
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null)
  const [draggingVideoId, setDraggingVideoId] = useState<number | null>(null)
  const [justDroppedVideoId, setJustDroppedVideoId] = useState<number | null>(null)
  const [dropIndicator, setDropIndicator] = useState<{
    index: number
    position: 'before' | 'after'
  } | null>(null)
  const [suppressReorderTransition, setSuppressReorderTransition] = useState(false)
  const [previewMove, setPreviewMove] = useState<{
    fromIndex: number
    toIndex: number
  } | null>(null)
  const [pendingFocusVideoId, setPendingFocusVideoId] = useState<number | null>(null)
  const [isFetchingAll, setIsFetchingAll] = useState(false)
  const handleRefs = useRef<Record<number, HTMLButtonElement | null>>({})
  const keyboardPreviewTimeoutRef = useRef<number | null>(null)
  const dragCleanupTimeoutRef = useRef<number | null>(null)
  const reorderTransitionTimeoutRef = useRef<number | null>(null)
  const dropTargetRef = useRef<{
    sourceIndex: number
    toIndex: number
  } | null>(null)
  const dragCommittedRef = useRef(false)
  const queueBuiltRef = useRef<{ slug: string; sort: SortOrder | null } | null>(null)
  const searchQuery = useSearchStore((s) => s.searchQuery)
  const debouncedPlaylistSearch = useDebounce(searchQuery, 200)
  const { openPlaylistSelector, playlistSelectorDialog } = usePlaylistSelectorDialog()

  const {
    videos,
    playlist,
    isLoading,
    error,
    hasNextPage = false,
    fetchNextPage,
    isFetchingNextPage = false,
  } = useInfinitePlaylist(slug ?? null, {
    sort: sortOrder,
    q: debouncedPlaylistSearch.trim() || undefined,
  })

  const videoIdsQuery = usePlaylistVideoIds(slug ?? null)

  const sentinelRef = useInfiniteScroll(fetchNextPage, hasNextPage, isFetchingNextPage)

  const isWatchLater = playlist?.type === 'WATCH_LATER'
  const isLikes = playlist?.type === 'LIKES'
  const isProtected = isWatchLater || isLikes
  const displayName = playlist ? getPlaylistDisplayName(playlist, t) : ''
  useSetSearchPlaceholder(
    displayName ? t('playlistView.searchPlaceholder', { name: displayName }) : undefined,
  )

  const canDrag = sortOrder === 'position' && !debouncedPlaylistSearch.trim()

  useEffect(() => {
    if (pendingFocusVideoId == null) return
    handleRefs.current[pendingFocusVideoId]?.focus()
    setPendingFocusVideoId(null)
  }, [pendingFocusVideoId, videos])

  useEffect(
    () => () => {
      if (keyboardPreviewTimeoutRef.current != null) {
        window.clearTimeout(keyboardPreviewTimeoutRef.current)
      }
      if (dragCleanupTimeoutRef.current != null) {
        window.clearTimeout(dragCleanupTimeoutRef.current)
      }
      if (reorderTransitionTimeoutRef.current != null) {
        window.clearTimeout(reorderTransitionTimeoutRef.current)
      }
      cleanupDragPreviewImage()
    },
    [],
  )

  useEffect(() => {
    if (!error) return
    push(t('playlistView.loadError'), 'error')
  }, [error, push, t])

  const handleContextMenu = useCallback(
    (video: Video, anchor: HTMLElement) => {
      menu.open(anchor, video)
    },
    [menu],
  )

  const handlePlay = useCallback(
    async (video: Video) => {
      if (!slug) return
      if (currentVideoId === video.id) {
        togglePlayback()
        return
      }
      const queueMatchesView =
        playerState !== 'hidden' &&
        queueBuiltRef.current?.slug === slug &&
        queueBuiltRef.current?.sort === sortOrder &&
        usePlayerStore.getState().queue.some((v) => v.id === video.id)
      if (queueMatchesView) {
        play(video)
        return
      }
      try {
        const full = await queryClient.fetchQuery(
          playlistDetailQueryOptions(slug, { sort: sortOrder }),
        )
        const allVideos = full.videos.map((item) => item.video)
        setQueue(allVideos, displayName)
        queueBuiltRef.current = { slug, sort: sortOrder }
        play(video)
      } catch {
        push(t('common.error'), 'error')
      }
    },
    [
      currentVideoId,
      togglePlayback,
      playerState,
      queryClient,
      slug,
      sortOrder,
      setQueue,
      play,
      displayName,
      push,
      t,
    ],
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

  const handlePlayAll = useCallback(async () => {
    if (!slug || (playlist?.videoCount ?? 0) === 0) return
    setIsFetchingAll(true)
    try {
      const full = await queryClient.fetchQuery(
        playlistDetailQueryOptions(slug, { sort: sortOrder }),
      )
      const allVideos = full.videos.map((item) => item.video)
      setQueue(allVideos, displayName)
      queueBuiltRef.current = { slug, sort: sortOrder }
      play(allVideos[0])
    } catch {
      push(t('common.error'), 'error')
    } finally {
      setIsFetchingAll(false)
    }
  }, [slug, playlist, queryClient, sortOrder, setQueue, play, displayName, push, t])

  const handleShuffle = useCallback(async () => {
    if (!slug || (playlist?.videoCount ?? 0) === 0) return
    setIsFetchingAll(true)
    try {
      const full = await queryClient.fetchQuery(playlistDetailQueryOptions(slug))
      const shuffled = [...full.videos].sort(() => Math.random() - 0.5)
      const allVideos = shuffled.map((item) => item.video)
      setQueue(allVideos, displayName)
      queueBuiltRef.current = { slug, sort: null }
      play(allVideos[0])
    } catch {
      push(t('common.error'), 'error')
    } finally {
      setIsFetchingAll(false)
    }
  }, [slug, playlist, queryClient, setQueue, play, displayName, push, t])

  const handleReorder = useCallback(
    async (fromIndex: number, toIndex: number) => {
      if (!slug) return
      if (reorderTransitionTimeoutRef.current != null) {
        window.clearTimeout(reorderTransitionTimeoutRef.current)
      }
      setSuppressReorderTransition(true)
      const focusVideoId = videos[fromIndex]?.video.id

      const { data: videoIdsData } = await videoIdsQuery.refetch()
      if (!videoIdsData) {
        push(t('common.error'), 'error')
        return
      }

      const allIds = [...videoIdsData.ids]
      const movedId = allIds[fromIndex]
      allIds.splice(fromIndex, 1)
      allIds.splice(toIndex, 0, movedId)

      reorderVideos(
        { playlistSlug: slug, videoIds: [...allIds].reverse() },
        { onError: () => push(t('common.error'), 'error') },
      )
      if (focusVideoId !== undefined) setPendingFocusVideoId(focusVideoId)
      reorderTransitionTimeoutRef.current = window.setTimeout(() => {
        setSuppressReorderTransition(false)
        reorderTransitionTimeoutRef.current = null
      }, 0)
    },
    [slug, videos, videoIdsQuery, reorderVideos, push, t],
  )

  const commitPendingDrop = () => {
    if (dragCommittedRef.current) return false
    const pendingDrop = dropTargetRef.current
    if (!pendingDrop) return false
    dragCommittedRef.current = true
    dropTargetRef.current = null
    setDraggingIndex(null)
    setDraggingVideoId(null)
    setDropIndicator(null)
    setPreviewMove(null)
    void handleReorder(pendingDrop.sourceIndex, pendingDrop.toIndex)
    return true
  }

  const handleRemove = useCallback(
    (video: Video) => {
      if (!slug) return
      removeVideo(
        { playlistSlug: slug, videoId: video.id },
        {
          onSuccess: () =>
            push(
              t('toast.removedFromPlaylist', { name: displayName }),
              'success',
              video.thumbnailUrl ?? undefined,
              video.title,
              {
                label: t('toast.undo'),
                onClick: () => addVideo({ playlistSlug: slug, videoId: video.id }),
              },
              HIDE_TOAST_DURATION,
            ),
        },
      )
    },
    [slug, removeVideo, addVideo, push, t, displayName],
  )

  const menuItems: ContextMenuEntry[] = useMemo(() => {
    const video = menu.data

    if (!video) return []

    return [
      ...createVideoContextMenuItems(video, t, [
        {
          type: 'addToQueue',
          label: t('playlistView.contextMenu.addToQueue'),
          onSelect: (video) => {
            addToQueue(video)
            push(t('toast.addedToQueue'), 'success', video.thumbnailUrl ?? undefined, video.title)
          },
        },
        {
          type: 'saveToPlaylist',
          label: t('playlistView.contextMenu.saveToPlaylist'),
          onSelect: openPlaylistSelector,
        },
      ]),
      ...(slug !== undefined
        ? [
            { separator: true as const },
            ...createVideoContextMenuItems(video, t, [
              {
                type: 'removeFromPlaylist',
                label: t('playlistView.contextMenu.removeFromPlaylist', {
                  name: displayName,
                }),
                tone: 'danger',
                onSelect: handleRemove,
              },
            ]),
            ...((playlist?.videoCount ?? 0) > 1
              ? [
                  { separator: true as const },
                  {
                    icon: <Icon name="move-first" aria-hidden />,
                    label: t('playlistView.contextMenu.moveToFirst'),
                    onClick: () =>
                      moveVideo(
                        { playlistSlug: slug, videoId: video.id, direction: 'last' },
                        {
                          onSuccess: () =>
                            push(
                              t('toast.movedToFirst'),
                              'success',
                              video.thumbnailUrl ?? undefined,
                              video.title,
                            ),
                          onError: () => push(t('common.error'), 'error'),
                        },
                      ),
                  },
                  {
                    icon: <Icon name="move-last" aria-hidden />,
                    label: t('playlistView.contextMenu.moveToLast'),
                    onClick: () =>
                      moveVideo(
                        { playlistSlug: slug, videoId: video.id, direction: 'first' },
                        {
                          onSuccess: () =>
                            push(
                              t('toast.movedToLast'),
                              'success',
                              video.thumbnailUrl ?? undefined,
                              video.title,
                            ),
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
                  { playlistSlug: slug, videoId: video.id },
                  {
                    onSuccess: () =>
                      push(
                        t('toast.thumbnailSet'),
                        'success',
                        video.thumbnailUrl ?? undefined,
                        video.title,
                      ),
                    onError: () => push(t('common.error'), 'error'),
                  },
                ),
            },
          ]
        : []),
    ]
  }, [
    menu.data,
    slug,
    playlist,
    moveVideo,
    setThumbnail,
    removeVideo,
    handleRemove,
    push,
    t,
    openPlaylistSelector,
    addToQueue,
    displayName,
  ])

  const playlistMenuItems: ContextMenuEntry[] = useMemo(
    () =>
      playlist
        ? [
            ...(playlist.thumbnailUrl
              ? [
                  {
                    icon: <Icon name="image" aria-hidden />,
                    label: t('playlistView.resetThumbnail'),
                    onClick: () =>
                      resetThumbnail(
                        { playlistSlug: slug! },
                        {
                          onSuccess: () => push(t('toast.thumbnailReset')),
                          onError: () => push(t('common.error'), 'error'),
                        },
                      ),
                  },
                ]
              : []),
            {
              icon: <Icon name="add" aria-hidden />,
              label: t('playlistView.addVideoMenuItem'),
              onClick: () => setShowAddExternal(true),
            },
            ...(!isProtected
              ? [
                  {
                    icon: <Icon name="edit" aria-hidden />,
                    label: t('playlistView.renameAriaLabel'),
                    onClick: () => setShowRename(true),
                  },
                  {
                    icon: <Icon name="delete" aria-hidden />,
                    label: t('playlistView.deletePlaylistMenuItem'),
                    tone: 'danger' as const,
                    onClick: () => setShowDelete(true),
                  },
                ]
              : []),
          ]
        : [],
    [isProtected, playlist, push, resetThumbnail, slug, t],
  )

  const firstThumbnail = playlist?.thumbnailUrl ?? videos[0]?.video.thumbnailUrl ?? undefined
  const dominantColor = useDominantColor(firstThumbnail)

  return (
    <div className={sidebarOpen ? styles.container : styles.containerNoMenu}>
      {(isLoading || error) && <PlaylistViewSkeleton />}

      {!error && playlist && (
        <div className={styles.layout}>
          <div
            className={styles.sidePanelOuter}
            style={{ '--dominant-color': dominantColor } as React.CSSProperties}
          >
            {firstThumbnail && (
              <img
                className={styles.sidePanelBlurBg}
                src={firstThumbnail}
                alt=""
                aria-hidden="true"
              />
            )}
            <div className={styles.sidePanel}>
              <div className={styles.sidePanelContent}>
                {firstThumbnail ? (
                  <button
                    type="button"
                    className={styles.thumbnailButton}
                    aria-label={t('playlistView.playAllAriaLabel')}
                    onClick={handlePlayAll}
                    disabled={isFetchingAll}
                  >
                    <img
                      className={styles.thumbnail}
                      src={firstThumbnail}
                      alt={t('playlistView.thumbnailAlt', { name: displayName })}
                    />
                    <span className={styles.thumbnailOverlay} aria-hidden="true">
                      <Icon name="play" aria-hidden />
                      <span>{t('playlistView.playAllText')}</span>
                    </span>
                  </button>
                ) : (
                  <div className={styles.thumbnail} />
                )}
                <div className={styles.playlistTitle}>{displayName}</div>
                <div className={styles.playlistMeta}>
                  {t('playlistView.videoCount', { count: playlist.videoCount ?? 0 })}
                  {playlist.updatedAt && ` • ${formatRelativeDate(playlist.updatedAt, t)}`}
                </div>
                <div className={styles.optionsActionRow}>
                  <IconButton
                    className={`${styles.iconButton} ${styles.glassIconButton}`}
                    label={t('playlistView.optionsAriaLabel')}
                    onClick={(e) => {
                      const anchor = e.currentTarget
                      setPlaylistMenuAnchor((current) => (current === anchor ? null : anchor))
                    }}
                    aria-expanded={playlistMenuAnchor !== null}
                    aria-haspopup="menu"
                    icon="more-vert"
                  />
                </div>
                <div className={styles.playbackActionRow}>
                  <Button
                    variant="primary"
                    className={styles.playbackActionButton}
                    onClick={handlePlayAll}
                    aria-label={t('playlistView.playAllAriaLabel')}
                    disabled={isFetchingAll}
                    icon="play"
                  >
                    {t('playlistView.playAllText')}
                  </Button>
                  <Button
                    variant="blurred"
                    className={`${styles.playbackActionButton} ${styles.shuffleButton}`}
                    onClick={handleShuffle}
                    aria-label={t('playlistView.shuffleAriaLabel')}
                    disabled={isFetchingAll}
                    icon="shuffle"
                  >
                    {t('playlistView.shuffleAriaLabel')}
                  </Button>
                </div>
              </div>
            </div>
          </div>

          <div className={styles.content}>
            <div className={styles.sortBar}>
              <DropdownSelect
                value={sortOrder}
                options={[
                  { value: 'position', label: t('playlistView.sort.position') },
                  {
                    value: 'dateAddedNewest',
                    label: t('playlistView.sort.dateAddedNewest'),
                  },
                  {
                    value: 'dateAddedOldest',
                    label: t('playlistView.sort.dateAddedOldest'),
                  },
                  {
                    value: 'publishedNewest',
                    label: t('playlistView.sort.publishedNewest'),
                  },
                  {
                    value: 'publishedOldest',
                    label: t('playlistView.sort.publishedOldest'),
                  },
                ]}
                onChange={setSortOrder}
                ariaLabel={t('playlistView.sortAriaLabel')}
                className={styles.sortButton}
              />
            </div>
            {(playlist.videoCount ?? 0) === 0 && (
              <EmptyState
                title={t('playlistView.emptyPlaylist')}
                description={t('playlistView.emptyPlaylistDescription')}
              />
            )}
            {videos.length === 0 && debouncedPlaylistSearch.trim() && !isLoading && (
              <EmptyState title={t('search.noResults')} />
            )}
            <div
              className={styles.videoList}
              data-dragging={draggingVideoId != null ? 'true' : undefined}
              data-suppress-reorder-transition={suppressReorderTransition ? 'true' : undefined}
            >
              {videos.map((item, index) => (
                <div
                  key={item.id}
                  data-reorder-item="true"
                  data-drag-origin={draggingVideoId === item.video.id ? 'true' : undefined}
                  className={[
                    styles.videoItem,
                    canDrag ? styles.videoItemDraggable : '',
                    draggingVideoId === item.video.id ? styles.videoItemDragging : '',
                    justDroppedVideoId === item.video.id ? styles.videoItemDropped : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  data-drop-position={
                    dropIndicator?.index === index ? dropIndicator.position : undefined
                  }
                  data-preview-shift={
                    previewMove
                      ? (getPreviewShift(previewMove.fromIndex, previewMove.toIndex, index) ??
                        undefined)
                      : undefined
                  }
                  onDragOver={
                    canDrag
                      ? (e) => {
                          e.preventDefault()
                          if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'
                          if (draggingIndex == null) return
                          if (draggingIndex === index) {
                            dropTargetRef.current = null
                            setDropIndicator(null)
                            setPreviewMove(null)
                            return
                          }
                          const placeAfter = shouldDropAfter(
                            draggingIndex,
                            index,
                            e.currentTarget.getBoundingClientRect(),
                            e.clientY,
                          )
                          const nextIndex = getDropIndex(draggingIndex, index, placeAfter)
                          dropTargetRef.current = {
                            sourceIndex: draggingIndex,
                            toIndex: nextIndex,
                          }
                          setDropIndicator({ index, position: placeAfter ? 'after' : 'before' })
                          setPreviewMove({ fromIndex: draggingIndex, toIndex: nextIndex })
                        }
                      : undefined
                  }
                  onDrop={
                    canDrag
                      ? (e) => {
                          e.preventDefault()
                          const sourceIndex = getDragSourceNumber(e.dataTransfer, draggingIndex)
                          if (sourceIndex == null) return
                          const pendingDrop =
                            dropTargetRef.current?.sourceIndex === sourceIndex
                              ? dropTargetRef.current
                              : null
                          if (pendingDrop) {
                            commitPendingDrop()
                            return
                          }
                          if (!pendingDrop && sourceIndex === index) return
                          if (dragCleanupTimeoutRef.current != null) {
                            window.clearTimeout(dragCleanupTimeoutRef.current)
                            dragCleanupTimeoutRef.current = null
                          }
                          const toIndex = getDropIndex(
                            sourceIndex,
                            index,
                            shouldDropAfter(
                              sourceIndex,
                              index,
                              e.currentTarget.getBoundingClientRect(),
                              e.clientY,
                            ),
                          )
                          dragCommittedRef.current = true
                          setDraggingIndex(null)
                          setDraggingVideoId(null)
                          setDropIndicator(null)
                          setPreviewMove(null)
                          dropTargetRef.current = null
                          void handleReorder(sourceIndex, toIndex)
                        }
                      : undefined
                  }
                >
                  <VideoListItem
                    className={styles.videoItemContent}
                    video={item.video}
                    onPlay={handlePlay}
                    playButtonLabel={getPlayButtonLabel(item.video)}
                    menuButtonLabel={t('playlistView.videoOptionsAriaLabel', {
                      title: item.video.title,
                    })}
                    onMenuClick={handleContextMenu}
                    onNavigateToChannel={navigateToChannel}
                    surfacePlayable
                    titleContent={
                      debouncedPlaylistSearch
                        ? highlightText(item.video.title, debouncedPlaylistSearch).map((seg, i) =>
                            seg.highlight ? <mark key={i}>{seg.text}</mark> : seg.text,
                          )
                        : item.video.title
                    }
                    leading={
                      <div className={styles.positionCell}>
                        <span className={styles.positionNumber} aria-hidden={canDrag}>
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
                              total: videos.length,
                            })}
                            title={t('playlistView.reorderVideoHint')}
                            draggable
                            onClick={(e) => e.stopPropagation()}
                            onDragStart={(e) => {
                              if (videoIdsQuery.isFetching) return
                              e.stopPropagation()
                              if (dragCleanupTimeoutRef.current != null) {
                                window.clearTimeout(dragCleanupTimeoutRef.current)
                                dragCleanupTimeoutRef.current = null
                              }
                              dropTargetRef.current = null
                              dragCommittedRef.current = false
                              setJustDroppedVideoId(null)
                              if (e.dataTransfer) {
                                e.dataTransfer.effectAllowed = 'move'
                                e.dataTransfer.setData('text/plain', String(index))
                                setDragPreviewImage(
                                  e.currentTarget as HTMLButtonElement,
                                  e.dataTransfer,
                                  e.clientX,
                                  e.clientY,
                                  styles.dragPreview,
                                )
                              }
                              setDraggingIndex(index)
                              setDraggingVideoId(item.video.id)
                            }}
                            onDragEnd={(e) => {
                              e.stopPropagation()
                              cleanupDragPreviewImage()
                              commitPendingDrop()
                              dragCleanupTimeoutRef.current = window.setTimeout(() => {
                                setJustDroppedVideoId(item.video.id)
                                setDraggingIndex(null)
                                setDraggingVideoId(null)
                                setDropIndicator(null)
                                setPreviewMove(null)
                                dropTargetRef.current = null
                                setTimeout(() => setJustDroppedVideoId(null), 300)
                                dragCleanupTimeoutRef.current = null
                              }, 0)
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'ArrowUp' && index > 0) {
                                e.preventDefault()
                                if (keyboardPreviewTimeoutRef.current != null) {
                                  window.clearTimeout(keyboardPreviewTimeoutRef.current)
                                }
                                setPreviewMove({ fromIndex: index, toIndex: index - 1 })
                                keyboardPreviewTimeoutRef.current = window.setTimeout(() => {
                                  void handleReorder(index, index - 1)
                                  setPreviewMove(null)
                                  keyboardPreviewTimeoutRef.current = null
                                }, REORDER_PREVIEW_DELAY_MS)
                              }
                              if (e.key === 'ArrowDown' && index < videos.length - 1) {
                                e.preventDefault()
                                if (keyboardPreviewTimeoutRef.current != null) {
                                  window.clearTimeout(keyboardPreviewTimeoutRef.current)
                                }
                                setPreviewMove({ fromIndex: index, toIndex: index + 1 })
                                keyboardPreviewTimeoutRef.current = window.setTimeout(() => {
                                  void handleReorder(index, index + 1)
                                  setPreviewMove(null)
                                  keyboardPreviewTimeoutRef.current = null
                                }, REORDER_PREVIEW_DELAY_MS)
                              }
                            }}
                          >
                            <Icon name="drag-handle" aria-hidden />
                          </button>
                        )}
                      </div>
                    }
                    overlay={
                      currentVideoId === item.video.id ? (
                        <NowPlayingOverlay isPlaying={storeIsPlaying} />
                      ) : null
                    }
                    stopPropagation
                    thumbnailAlt={item.video.title}
                  />
                </div>
              ))}
            </div>
            <div ref={sentinelRef} className={styles.sentinel} aria-hidden="true" />
            {isFetchingNextPage && (
              <p className={styles.loadingMore} aria-live="polite">
                {t('playlistView.loading')}
              </p>
            )}
          </div>
        </div>
      )}

      {menu.anchor && (
        <ContextMenu
          anchor={menu.anchor}
          items={menuItems}
          placement="bottom-start"
          onClose={menu.close}
        />
      )}

      {playlistMenuAnchor && (
        <ContextMenu
          anchor={playlistMenuAnchor}
          items={playlistMenuItems}
          label={t('playlistView.optionsAriaLabel')}
          placement="bottom-start"
          onClose={() => setPlaylistMenuAnchor(null)}
        />
      )}

      {showAddExternal && slug && playlist && (
        <AddExternalVideoDialog
          playlistSlug={slug}
          playlistName={displayName}
          onClose={() => setShowAddExternal(false)}
        />
      )}

      {playlistSelectorDialog}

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
