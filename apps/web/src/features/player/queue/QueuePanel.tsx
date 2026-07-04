import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { useShallow } from 'zustand/react/shallow'
import type { Video } from '@shared/schemas/video.schema'
import { PLAYER_STATE, usePlayerStore } from '@/stores/player-store'
import { HIDE_TOAST_DURATION, useToastStore } from '@/stores/toast-store'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { Icon } from '@/components/ui/icon/Icon'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { createVideoContextMenuItems } from '@/components/ui/context-menu/video-context-menu'
import { useAddVideoToPlaylist, useRemoveVideoFromPlaylist } from '@/api/playlists'
import { PlaylistSelectorDialog } from '@/features/playlists/dialogs/PlaylistSelectorDialog'
import { SubscribeConfirmDialog } from '@/features/player/subscribe-confirm-dialog/SubscribeConfirmDialog'
import { CollapsibleSection } from '@/components/ui/collapsible-section/CollapsibleSection'
import { ChannelNameLink } from '@/components/ui/channel-name-link/ChannelNameLink'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { VideoThumbnail } from '@/components/ui/video-thumbnail/VideoThumbnail'
import { NowPlayingOverlay } from '@/features/player/now-playing-overlay/NowPlayingOverlay'
import { isVideoSurfaceExempt } from '@/lib/is-video-surface-exempt'
import { useDominantColor } from '@/hooks/use-dominant-color'
import { useDragReorder } from '@/hooks/use-drag-reorder'
import { useInfiniteScroll } from '@/hooks/use-infinite-scroll'
import styles from './QueuePanel.module.css'

interface QueuePanelProps {
  onWatchLater: (video: Video) => void
  onSaveToPlaylist: (video: Video) => void
  defaultExpanded?: boolean
  bodyOnly?: boolean
}

export function QueuePanel({
  onWatchLater,
  onSaveToPlaylist,
  defaultExpanded,
  bodyOnly,
}: QueuePanelProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const push = useToastStore((s) => s.push)
  const { navigateToChannel, pendingChannel, clearPendingChannel } =
    useChannelNavigateWithSubscribeCheck()

  const menu = useContextMenuState<Video>()
  const { mutate: removeVideoFromPlaylist } = useRemoveVideoFromPlaylist()
  const { mutate: addVideoToPlaylist } = useAddVideoToPlaylist()
  const [showSaveDialog, setShowSaveDialog] = useState(false)
  const handleRefs = useRef<Record<number, HTMLButtonElement | null>>({})
  const activeItemRef = useRef<HTMLLIElement | null>(null)

  const {
    queue,
    currentPosition,
    currentVideoId,
    isPlaying,
    playerState,
    play,
    removeFromQueue,
    addToQueue,
    insertIntoQueue,
    clearQueue,
    reorderQueueItem,
    queueSourceName,
    queueSourceSlug,
    queueHasMore,
    queueTotal,
    loadMoreQueue,
    repeatMode,
    shuffleEnabled,
    shuffleRemainingIds,
    cycleRepeatMode,
    toggleShuffle,
    minimize,
  } = usePlayerStore(
    useShallow((s) => ({
      queue: s.queue,
      currentPosition: s.currentPosition,
      currentVideoId: s.currentVideo?.id ?? null,
      isPlaying: s.isPlaying,
      playerState: s.playerState,
      play: s.play,
      removeFromQueue: s.removeFromQueue,
      addToQueue: s.addToQueue,
      insertIntoQueue: s.insertIntoQueue,
      clearQueue: s.clearQueue,
      reorderQueueItem: s.reorderQueueItem,
      queueSourceName: s.queueSourceName,
      queueSourceSlug: s.queueSourceSlug,
      queueHasMore: s.queueHasMore,
      queueTotal: s.queueTotal,
      loadMoreQueue: s.loadMoreQueue,
      repeatMode: s.repeatMode,
      shuffleEnabled: s.shuffleEnabled,
      shuffleRemainingIds: s.shuffleRemainingIds,
      cycleRepeatMode: s.cycleRepeatMode,
      toggleShuffle: s.toggleShuffle,
      minimize: s.minimize,
    })),
  )
  const activeVideo = queue[currentPosition]
  const dominantColor = useDominantColor(activeVideo?.thumbnailUrl ?? undefined)

  const isPlaylistQueue = queueSourceSlug != null
  const canDrag = !isPlaylistQueue
  const totalCount = queueTotal > 0 ? queueTotal : queue.length

  const sentinelRef = useInfiniteScroll(loadMoreQueue, isPlaylistQueue && queueHasMore, false)

  const nextVideo = useMemo<Video | null>(() => {
    if (repeatMode === 'one') return activeVideo ?? null
    if (shuffleEnabled) {
      const nextId = shuffleRemainingIds[0]
      return nextId != null ? (queue.find((v) => v.id === nextId) ?? null) : null
    }
    const next = queue[currentPosition + 1]
    if (next) return next
    if (repeatMode === 'all') return queue[0] ?? null
    return null
  }, [repeatMode, shuffleEnabled, shuffleRemainingIds, queue, currentPosition, activeVideo])

  const collapsedContent = (
    <>
      <span className={styles.collapsedUpNext}>
        {nextVideo
          ? t('player.upNext', { title: nextVideo.title })
          : isPlaylistQueue
            ? t('player.queueEndPlaylist')
            : t('player.queueEndList')}
      </span>
      <span className={styles.collapsedCount}>
        {t('player.queueCollapsedCount', {
          current: currentPosition + 1,
          total: totalCount,
        })}
      </span>
    </>
  )

  const handleTitleClick = () => {
    if (!queueSourceSlug) return
    if (playerState === PLAYER_STATE.FULLSCREEN) minimize()
    navigate(`/playlists/${queueSourceSlug}`)
  }

  const repeatIcon =
    repeatMode === 'all' ? 'repeat-all' : repeatMode === 'one' ? 'repeat-one' : 'repeat'
  const repeatLabel =
    repeatMode === 'all'
      ? t('player.repeatAll')
      : repeatMode === 'one'
        ? t('player.repeatOne')
        : t('player.repeatOff')
  const shuffleIcon = shuffleEnabled ? 'shuffle-on' : 'shuffle'
  const shuffleLabel = shuffleEnabled ? t('player.shuffleOn') : t('player.shuffleOff')

  const {
    draggingId: draggingVideoId,
    justDroppedId: justDroppedVideoId,
    pendingFocusId,
    clearPendingFocusId,
    getContainerProps,
    getItemProps,
    getHandleProps,
  } = useDragReorder({
    items: queue,
    getItemId: (video) => video.id,
    onCommit: reorderQueueItem,
  })

  useEffect(() => {
    if (pendingFocusId == null) return
    handleRefs.current[pendingFocusId]?.focus()
    clearPendingFocusId()
  }, [pendingFocusId, queue, clearPendingFocusId])

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      const item = activeItemRef.current
      if (!item || item.offsetParent === null) return
      let container = item.parentElement
      while (container) {
        const overflowY = window.getComputedStyle(container).overflowY
        if (
          (overflowY === 'auto' || overflowY === 'scroll') &&
          container.scrollHeight > container.clientHeight
        ) {
          break
        }
        container = container.parentElement
      }
      if (!container) return
      const offset = item.getBoundingClientRect().top - container.getBoundingClientRect().top
      container.scrollTop += offset - (container.clientHeight - item.clientHeight) / 2
    })
    return () => window.cancelAnimationFrame(id)
  }, [currentPosition, playerState])

  const menuItems = useMemo<ContextMenuEntry[]>(() => {
    const video = menu.data

    if (!video) return []

    return [
      ...createVideoContextMenuItems(video, t, [
        { type: 'watchLater', onSelect: onWatchLater },
        { type: 'saveToPlaylist', onSelect: onSaveToPlaylist },
      ]),
      { separator: true as const },
      isPlaylistQueue && queueSourceSlug
        ? {
            icon: <Icon name="delete" aria-hidden />,
            label: t('player.removeFromPlaylist'),
            tone: 'danger' as const,
            onClick: () => {
              const playlistSlug = queueSourceSlug
              const removedIndex = queue.findIndex((v) => v.id === video.id)
              removeVideoFromPlaylist(
                { playlistSlug, videoId: video.id },
                {
                  onSuccess: () => {
                    removeFromQueue(video.id)
                    push(
                      t('toast.removedFromPlaylist', { name: queueSourceName }),
                      'success',
                      video.thumbnailUrl ?? undefined,
                      video.title,
                      {
                        label: t('toast.undo'),
                        onClick: () => {
                          addVideoToPlaylist({ playlistSlug, videoId: video.id })
                          insertIntoQueue(video, removedIndex)
                        },
                      },
                      HIDE_TOAST_DURATION,
                    )
                  },
                },
              )
            },
          }
        : {
            icon: <Icon name="delete" aria-hidden />,
            label: t('player.removeFromQueue'),
            tone: 'danger' as const,
            onClick: () => {
              removeFromQueue(video.id)
              push(
                t('toast.removedFromQueue'),
                'success',
                video.thumbnailUrl ?? undefined,
                video.title,
                { label: t('toast.undo'), onClick: () => addToQueue(video) },
                HIDE_TOAST_DURATION,
              )
            },
          },
    ]
  }, [
    menu.data,
    onWatchLater,
    onSaveToPlaylist,
    isPlaylistQueue,
    queueSourceSlug,
    queueSourceName,
    removeVideoFromPlaylist,
    addVideoToPlaylist,
    removeFromQueue,
    addToQueue,
    insertIntoQueue,
    queue,
    push,
    t,
  ])

  const activeMenuVideoId = menu.data?.id ?? null

  if (queue.length <= 1) return null

  const queueList = (
    <ul
      role="list"
      className={`${styles.list}${bodyOnly ? ` ${styles.listBodyOnly}` : ''}`}
      {...getContainerProps()}
    >
      {queue.map((video, index) => {
        const isActive = index === currentPosition
        const isCurrentVideo = currentVideoId === video.id
        const itemProps = getItemProps(index, video)
        const handleProps = getHandleProps(index, video)
        return (
          <li
            key={video.id}
            ref={isActive ? activeItemRef : undefined}
            className={`${styles.item}${isActive ? ` ${styles.itemActive}` : ''}${draggingVideoId === video.id ? ` ${styles.itemDragging}` : ''}${justDroppedVideoId === video.id ? ` ${styles.itemDropped}` : ''}`}
            style={isActive ? ({ '--dominant-color': dominantColor } as CSSProperties) : undefined}
            aria-current={isActive ? 'true' : undefined}
            {...(canDrag
              ? itemProps
              : {
                  'data-reorder-item': itemProps['data-reorder-item'],
                  'data-drag-origin': itemProps['data-drag-origin'],
                })}
            onClick={(e) => {
              if (isVideoSurfaceExempt(e.target)) return
              play(video)
            }}
          >
            <span className={styles.position}>
              <span className={styles.positionNumber} aria-hidden="true">
                {index + 1}
              </span>
              {canDrag && (
                <button
                  ref={(node) => {
                    handleRefs.current[video.id] = node
                  }}
                  type="button"
                  className={styles.dragHandle}
                  aria-label={t('player.reorderQueueItem', {
                    title: video.title,
                    current: index + 1,
                    total: queue.length,
                  })}
                  title={t('player.reorderQueueItemHint')}
                  onClick={(e) => e.stopPropagation()}
                  {...handleProps}
                >
                  <Icon name="drag-handle" aria-hidden />
                </button>
              )}
            </span>

            <VideoThumbnail
              thumbnailUrl={video.thumbnailUrl}
              title={video.title}
              onClick={() => play(video)}
              buttonLabel={t('player.playQueueVideo', { title: video.title })}
              overlay={
                isCurrentVideo ? (
                  <NowPlayingOverlay isPlaying={isPlaying} className={styles.nowPlayingOverlay} />
                ) : null
              }
              duration={video.duration}
              savedPosition={video.savedPosition}
              variant="queue"
            />

            <div className={styles.videoInfo}>
              <button
                className={styles.playButton}
                onClick={() => play(video)}
                aria-label={t('player.playQueueVideo', { title: video.title })}
              >
                <span className={styles.videoTitle}>{video.title}</span>
              </button>
              <ChannelNameLink
                channelName={video.channelName}
                channelYoutubeId={video.channelYoutubeId}
                channelYoutubeUrl={video.channelYoutubeUrl}
                onNavigate={navigateToChannel}
              />
            </div>

            <IconButton
              label={t('player.queueItemOptions', { title: video.title })}
              aria-haspopup="menu"
              aria-expanded={activeMenuVideoId === video.id}
              onClick={(e) => {
                e.stopPropagation()
                menu.open(e.currentTarget, video)
              }}
              icon="more-vert"
            />
          </li>
        )
      })}
      {isPlaylistQueue && queueHasMore && (
        <li className={styles.sentinel} aria-hidden="true">
          <div ref={sentinelRef} />
        </li>
      )}
    </ul>
  )

  return (
    <>
      {bodyOnly ? (
        queueList
      ) : (
        <CollapsibleSection
          title={queueSourceName || t('player.queue')}
          defaultExpanded={defaultExpanded}
          headerClassName={styles.queueHeader}
          bodyClassName={styles.queueBody}
          collapsedContent={collapsedContent}
          collapsedClassName={styles.queueCollapsed}
          style={{ '--dominant-color': dominantColor } as CSSProperties}
          onTitleClick={isPlaylistQueue ? handleTitleClick : undefined}
          titleAriaLabel={
            isPlaylistQueue
              ? t('player.goToPlaylist', { name: queueSourceName || t('player.queue') })
              : undefined
          }
        >
          <div className={styles.actions}>
            <span className={styles.queueMeta}>
              {t('player.queuePosition', { current: currentPosition + 1, total: totalCount })}
            </span>
            <div
              className={`${styles.actionsButtons}${isPlaylistQueue ? ` ${styles.actionsButtonsLeft}` : ''}`}
            >
              {isPlaylistQueue ? (
                <>
                  <IconButton
                    label={repeatLabel}
                    onClick={cycleRepeatMode}
                    icon={repeatIcon}
                    variant="primary"
                  />
                  <IconButton
                    label={shuffleLabel}
                    onClick={toggleShuffle}
                    icon={shuffleIcon}
                    variant="primary"
                  />
                </>
              ) : (
                <>
                  <button
                    className={styles.secondaryButton}
                    onClick={() => setShowSaveDialog(true)}
                  >
                    <Icon name="save-to-playlist" aria-hidden />
                    {t('player.saveQueue')}
                  </button>
                  <button className={styles.secondaryButton} onClick={clearQueue}>
                    {t('player.clearQueue')}
                  </button>
                </>
              )}
            </div>
          </div>

          {queueList}
        </CollapsibleSection>
      )}

      {menu.anchor && (
        <ContextMenu
          anchor={menu.anchor}
          items={menuItems}
          placement="bottom-end"
          onClose={menu.close}
        />
      )}

      {showSaveDialog && (
        <PlaylistSelectorDialog
          mode="queue"
          queue={queue}
          onClose={() => setShowSaveDialog(false)}
        />
      )}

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
