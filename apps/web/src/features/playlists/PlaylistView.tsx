import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchStore } from '@/stores/search-store'
import { useParams } from 'react-router-dom'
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
  useSetPlaylistThumbnail,
} from '@/api/playlists'
import { usePlayerStore } from '@/stores/player-store'
import { HIDE_TOAST_DURATION, useToastStore } from '@/stores/toast-store'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { createVideoContextMenuItems } from '@/components/ui/context-menu/video-context-menu'
import { Icon } from '@/components/ui/icon/Icon'
import { DropdownSelect } from '@/components/ui/dropdown-select/DropdownSelect'
import { useDebounce } from '@/hooks/use-debounce'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { useInfiniteScroll } from '@/hooks/use-infinite-scroll'
import { SubscribeConfirmDialog } from '@/features/player/subscribe-confirm-dialog/SubscribeConfirmDialog'
import { getPlaylistDisplayName } from '@/lib/playlist-display-name'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { PlaylistViewSkeleton } from '@/components/skeleton/playlist/PlaylistViewSkeleton'
import { useSetSearchPlaceholder } from '@/hooks/use-search-placeholder'
import { usePlaylistSelectorDialog } from '@/hooks/use-playlist-selector-dialog'
import { useDominantColor } from '@/hooks/use-dominant-color'
import { formatRelativeDate } from '@/lib/relative-date'
import { EmptyState } from '@/components/ui/empty-state/EmptyState'
import { useDragReorder } from '@/hooks/use-drag-reorder'
import { PlaylistVideoRow } from './PlaylistVideoRow'
import { PlaylistSidePanel } from './PlaylistSidePanel'
import styles from './PlaylistView.module.css'

type SortOrder =
  | 'position'
  | 'dateAddedNewest'
  | 'dateAddedOldest'
  | 'publishedNewest'
  | 'publishedOldest'
  | 'mostPopular'

interface PlaylistViewProps {
  sidebarOpen?: boolean
}

export function PlaylistView({ sidebarOpen = true }: PlaylistViewProps) {
  const { t } = useTranslation()
  const { slug } = useParams<{ slug: string }>()
  const queryClient = useQueryClient()
  const { navigateToChannel, pendingChannel, clearPendingChannel } =
    useChannelNavigateWithSubscribeCheck()
  const { mutate: removeVideo } = useRemoveVideoFromPlaylist()
  const { mutate: addVideo } = useAddVideoToPlaylist()
  const { mutate: moveVideo } = useMoveVideoInPlaylist()
  const { mutate: setThumbnail } = useSetPlaylistThumbnail()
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
  const [sortOrder, setSortOrder] = useState<SortOrder>('dateAddedNewest')
  const [isFetchingAll, setIsFetchingAll] = useState(false)
  const handleRefs = useRef<Record<number, HTMLButtonElement | null>>({})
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

  const handleReorder = useCallback(
    async (fromIndex: number, toIndex: number) => {
      if (!slug) return
      const { data: videoIdsData } = await videoIdsQuery.refetch()
      if (!videoIdsData) {
        push(t('common.error'), 'error')
        return
      }
      const allIds = [...videoIdsData.ids]
      const movedId = allIds[fromIndex]
      allIds.splice(fromIndex, 1)
      allIds.splice(toIndex, 0, movedId)
      // Positions are stored descending in the API — the list renders in reverse order
      reorderVideos(
        { playlistSlug: slug, videoIds: [...allIds].reverse() },
        { onError: () => push(t('common.error'), 'error') },
      )
    },
    [slug, videoIdsQuery, reorderVideos, push, t],
  )

  const {
    draggingId: draggingVideoId,
    justDroppedId: justDroppedVideoId,
    pendingFocusId,
    clearPendingFocusId,
    getContainerProps,
    getItemProps,
    getHandleProps,
  } = useDragReorder({
    items: videos,
    getItemId: (item) => item.video.id,
    onCommit: handleReorder,
    dragPreviewClassName: styles.dragPreview,
  })

  useEffect(() => {
    if (pendingFocusId == null) return
    handleRefs.current[pendingFocusId]?.focus()
    clearPendingFocusId()
  }, [pendingFocusId, videos, clearPendingFocusId])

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

  return (
    <div className={sidebarOpen ? styles.container : styles.containerNoMenu}>
      {(isLoading || error) && <PlaylistViewSkeleton />}

      {!error && playlist && (
        <div className={styles.layout}>
          <PlaylistSidePanel
            playlist={playlist}
            displayName={displayName}
            firstVideoThumbnail={videos[0]?.video.thumbnailUrl ?? null}
            isProtected={isProtected}
            isFetchingAll={isFetchingAll}
            onPlayAll={handlePlayAll}
            onShuffle={handleShuffle}
          />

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
                    value: 'mostPopular',
                    label: t('playlistView.sort.mostPopular'),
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
            <div className={styles.videoList} {...getContainerProps()}>
              {videos.map((item, index) => {
                const itemProps = getItemProps(index, item)
                const rawHandleProps = getHandleProps(index, item)
                const handleProps = {
                  ...rawHandleProps,
                  onDragStart: (e: React.DragEvent) => {
                    if (videoIdsQuery.isFetching) return
                    rawHandleProps.onDragStart(e)
                  },
                }
                return (
                  <div
                    key={item.id}
                    className={[
                      styles.videoItem,
                      canDrag ? styles.videoItemDraggable : '',
                      draggingVideoId === item.video.id ? styles.videoItemDragging : '',
                      justDroppedVideoId === item.video.id ? styles.videoItemDropped : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    {...(canDrag
                      ? itemProps
                      : {
                          'data-reorder-item': itemProps['data-reorder-item'],
                          'data-drag-origin': itemProps['data-drag-origin'],
                        })}
                  >
                    <PlaylistVideoRow
                      video={item.video}
                      index={index}
                      total={videos.length}
                      canDrag={canDrag}
                      isCurrentVideo={currentVideoId === item.video.id}
                      isPlaying={storeIsPlaying}
                      searchQuery={debouncedPlaylistSearch}
                      handleRefs={handleRefs}
                      dragHandleProps={canDrag ? handleProps : {}}
                      onPlay={handlePlay}
                      playButtonLabel={getPlayButtonLabel(item.video)}
                      onMenuClick={handleContextMenu}
                      onNavigateToChannel={navigateToChannel}
                    />
                  </div>
                )
              })}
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

      {playlistSelectorDialog}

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
