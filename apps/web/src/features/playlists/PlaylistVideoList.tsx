import { type RefObject, useCallback, useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { DEFAULT_PAGE_LIMIT } from '@shared/constants'
import {
  useAddVideoToPlaylist,
  useInfinitePlaylist,
  useMoveVideoInPlaylist,
  usePlaylistVideoIds,
  useRemoveVideoFromPlaylist,
  useReorderPlaylistVideos,
  useSetPlaylistThumbnail,
} from '@/api/playlists'
import { useSearchStore } from '@/stores/search-store'
import { usePlayerStore } from '@/stores/player-store'
import { HIDE_TOAST_DURATION, useToastStore } from '@/stores/toast-store'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { createVideoContextMenuItems } from '@/components/ui/context-menu/video-context-menu'
import { Icon } from '@/components/ui/icon/Icon'
import { EmptyState } from '@/components/ui/empty-state/EmptyState'
import { SubscribeConfirmDialog } from '@/features/player/subscribe-confirm-dialog/SubscribeConfirmDialog'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { useInfiniteScroll } from '@/hooks/use-infinite-scroll'
import { usePlaylistSelectorDialog } from '@/hooks/use-playlist-selector-dialog'
import { useDragReorder } from '@/hooks/use-drag-reorder'
import { useMediaQuery } from '@/hooks/use-media-query'
import { BREAKPOINT_QUERY } from '@/lib/breakpoints'
import { PlaylistVideoRow } from '@/features/playlists/PlaylistVideoRow'
import type { SortOrder } from '@/features/playlists/PlaylistView'
import styles from './PlaylistView.module.css'

interface PlaylistVideoListProps {
  slug: string
  sortOrder: SortOrder
  displayName: string
  videoCount: number
  queueBuiltRef: RefObject<{ slug: string; sort: SortOrder | null } | null>
  onSortChange: (sort: SortOrder) => void
}

export function PlaylistVideoList({
  slug,
  sortOrder,
  displayName,
  videoCount,
  queueBuiltRef,
  onSortChange,
}: PlaylistVideoListProps) {
  const { t } = useTranslation()
  const searchQuery = useSearchStore((s) => s.searchQuery)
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
  const handleRefs = useRef<Record<number, HTMLButtonElement | null>>({})
  const { openPlaylistSelector, playlistSelectorDialog } = usePlaylistSelectorDialog()

  const {
    videos,
    isLoading,
    hasNextPage = false,
    fetchNextPage,
    isFetchingNextPage = false,
  } = useInfinitePlaylist(slug, {
    sort: sortOrder,
    q: searchQuery.trim() || undefined,
  })

  const videoIdsQuery = usePlaylistVideoIds(slug)

  const sentinelRef = useInfiniteScroll(fetchNextPage, hasNextPage, isFetchingNextPage)

  const isMobile = useMediaQuery(BREAKPOINT_QUERY.md)

  const canDrag = sortOrder === 'position' && !searchQuery.trim() && !isMobile

  const handleReorder = useCallback(
    async (fromIndex: number, toIndex: number) => {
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

  const handleContextMenu = useCallback(
    (video: Video, anchor: HTMLElement) => {
      menu.open(anchor, video)
    },
    [menu],
  )

  const handlePlay = useCallback(
    (video: Video) => {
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
      const allVideos = videos.map((item) => item.video)
      const isSearching = searchQuery.trim().length > 0
      setQueue(allVideos, displayName, slug, {
        sort: sortOrder,
        page: Math.ceil(allVideos.length / DEFAULT_PAGE_LIMIT),
        hasMore: hasNextPage && !isSearching,
        total: videoCount,
      })
      queueBuiltRef.current = { slug, sort: sortOrder }
      play(video)
    },
    [
      currentVideoId,
      togglePlayback,
      playerState,
      queueBuiltRef,
      videos,
      searchQuery,
      slug,
      sortOrder,
      hasNextPage,
      videoCount,
      setQueue,
      play,
      displayName,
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

  const handleRemove = useCallback(
    (video: Video) => {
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
            const added = addToQueue(video)
            push(
              t(added ? 'toast.addedToQueue' : 'toast.alreadyInQueue'),
              'success',
              video.thumbnailUrl ?? undefined,
              video.title,
            )
          },
        },
        {
          type: 'saveToPlaylist',
          label: t('playlistView.contextMenu.saveToPlaylist'),
          onSelect: openPlaylistSelector,
        },
      ]),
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
      ...(videoCount > 1
        ? [
            { separator: true as const },
            {
              icon: <Icon name="move-first" aria-hidden />,
              label: t('playlistView.contextMenu.moveToFirst'),
              onClick: () =>
                moveVideo(
                  { playlistSlug: slug, videoId: video.id, direction: 'last' },
                  {
                    onSuccess: () => {
                      onSortChange('position')
                      push(
                        t('toast.movedToFirst'),
                        'success',
                        video.thumbnailUrl ?? undefined,
                        video.title,
                      )
                    },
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
                    onSuccess: () => {
                      onSortChange('position')
                      push(
                        t('toast.movedToLast'),
                        'success',
                        video.thumbnailUrl ?? undefined,
                        video.title,
                      )
                    },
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
  }, [
    menu.data,
    slug,
    videoCount,
    moveVideo,
    setThumbnail,
    handleRemove,
    push,
    t,
    openPlaylistSelector,
    addToQueue,
    displayName,
    onSortChange,
  ])

  return (
    <>
      {videos.length === 0 && searchQuery.trim() && !isLoading && (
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
                hideLeading={isMobile}
                isCurrentVideo={currentVideoId === item.video.id}
                isPlaying={storeIsPlaying}
                searchQuery={searchQuery}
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
    </>
  )
}
