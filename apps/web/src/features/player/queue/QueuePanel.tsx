import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import type { Video } from '@shared/schemas/video.schema'
import { usePlayerStore } from '@/stores/player-store'
import { useToastStore, HIDE_TOAST_DURATION } from '@/stores/toast-store'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { Icon } from '@/components/ui/icon/Icon'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { createVideoContextMenuItems } from '@/components/ui/context-menu/video-context-menu'
import { QueuePlaylistSelectorDialog } from '@/features/playlists/dialogs/QueuePlaylistSelectorDialog'
import { SubscribeConfirmDialog } from '@/components/ui/subscribe-confirm-dialog/SubscribeConfirmDialog'
import { CollapsibleSection } from '@/components/ui/collapsible-section/CollapsibleSection'
import {
  cleanupDragPreviewImage,
  getDragSourceNumber,
  getDropIndex,
  getPreviewShift,
  REORDER_PREVIEW_DELAY_MS,
  setDragPreviewImage,
  shouldDropAfter,
} from '@/lib/drag-utils.js'
import { ChannelNameLink } from '@/components/ui/channel-name-link/ChannelNameLink.js'
import { IconButton } from '@/components/ui/icon-button/IconButton.js'
import { VideoThumbnail } from '@/components/ui/video-thumbnail/VideoThumbnail.js'
import { NowPlayingOverlay } from '@/features/player/now-playing-overlay/NowPlayingOverlay.js'
import { isVideoSurfaceExempt } from '@/lib/is-video-surface-exempt.js'
import { useDominantColor } from '@/hooks/use-dominant-color'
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
  const push = useToastStore((s) => s.push)
  const { navigateToChannel, pendingChannel, clearPendingChannel } =
    useChannelNavigateWithSubscribeCheck()

  const menu = useContextMenuState<Video>()
  const [showSaveDialog, setShowSaveDialog] = useState(false)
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
  const handleRefs = useRef<Record<number, HTMLButtonElement | null>>({})
  const activeItemRef = useRef<HTMLLIElement | null>(null)
  const keyboardPreviewTimeoutRef = useRef<number | null>(null)
  const dragCleanupTimeoutRef = useRef<number | null>(null)
  const reorderTransitionTimeoutRef = useRef<number | null>(null)
  const dropTargetRef = useRef<{
    sourceIndex: number
    toIndex: number
  } | null>(null)
  const dragCommittedRef = useRef(false)

  const {
    queue,
    currentPosition,
    currentVideoId,
    isPlaying,
    playerState,
    play,
    removeFromQueue,
    addToQueue,
    clearQueue,
    reorderQueueItem,
    queueSourceName,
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
      clearQueue: s.clearQueue,
      reorderQueueItem: s.reorderQueueItem,
      queueSourceName: s.queueSourceName,
    })),
  )
  const activeVideo = queue[currentPosition]
  const dominantColor = useDominantColor(activeVideo?.thumbnailUrl ?? undefined)

  useEffect(() => {
    if (pendingFocusVideoId == null) return
    handleRefs.current[pendingFocusVideoId]?.focus()
    setPendingFocusVideoId(null)
  }, [pendingFocusVideoId, queue])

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
  }, [currentPosition, queue.length, playerState])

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

  const menuItems = useMemo<ContextMenuEntry[]>(() => {
    const video = menu.data

    if (!video) return []

    return [
      ...createVideoContextMenuItems(video, t, [
        { type: 'watchLater', onSelect: onWatchLater },
        { type: 'saveToPlaylist', onSelect: onSaveToPlaylist },
      ]),
      { separator: true as const },
      {
        icon: <Icon name="delete" aria-hidden />,
        label: t('player.removeFromQueue'),
        tone: 'danger',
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
  }, [menu.data, onWatchLater, onSaveToPlaylist, removeFromQueue, addToQueue, push, t])

  const commitPendingDrop = () => {
    if (dragCommittedRef.current) return false
    const pendingDrop = dropTargetRef.current
    if (!pendingDrop) return false
    if (reorderTransitionTimeoutRef.current != null) {
      window.clearTimeout(reorderTransitionTimeoutRef.current)
    }
    setSuppressReorderTransition(true)
    reorderQueueItem(pendingDrop.sourceIndex, pendingDrop.toIndex)
    dragCommittedRef.current = true
    dropTargetRef.current = null
    setDraggingIndex(null)
    setDraggingVideoId(null)
    setDropIndicator(null)
    setPreviewMove(null)
    reorderTransitionTimeoutRef.current = window.setTimeout(() => {
      setSuppressReorderTransition(false)
      reorderTransitionTimeoutRef.current = null
    }, 0)
    return true
  }

  const activeMenuVideoId = menu.data?.id ?? null

  if (queue.length <= 1) return null

  const queueList = (
    <ul
      role="list"
      className={`${styles.list}${bodyOnly ? ` ${styles.listBodyOnly}` : ''}`}
      data-dragging={draggingVideoId != null ? 'true' : undefined}
      data-suppress-reorder-transition={suppressReorderTransition ? 'true' : undefined}
    >
      {queue.map((video, index) => {
        const isActive = index === currentPosition
        const isCurrentVideo = currentVideoId === video.id
        const moveQueueItem = (targetIndex: number) => {
          if (keyboardPreviewTimeoutRef.current != null) {
            window.clearTimeout(keyboardPreviewTimeoutRef.current)
          }
          setPreviewMove({ fromIndex: index, toIndex: targetIndex })
          keyboardPreviewTimeoutRef.current = window.setTimeout(() => {
            reorderQueueItem(index, targetIndex)
            setPendingFocusVideoId(video.id)
            setPreviewMove(null)
            keyboardPreviewTimeoutRef.current = null
          }, REORDER_PREVIEW_DELAY_MS)
        }
        return (
          <li
            key={video.id}
            ref={isActive ? activeItemRef : undefined}
            data-reorder-item="true"
            data-drag-origin={draggingVideoId === video.id ? 'true' : undefined}
            className={`${styles.item}${isActive ? ` ${styles.itemActive}` : ''}${draggingVideoId === video.id ? ` ${styles.itemDragging}` : ''}${justDroppedVideoId === video.id ? ` ${styles.itemDropped}` : ''}`}
            style={isActive ? ({ '--dominant-color': dominantColor } as CSSProperties) : undefined}
            aria-current={isActive ? 'true' : undefined}
            data-drop-position={dropIndicator?.index === index ? dropIndicator.position : undefined}
            data-preview-shift={
              previewMove
                ? (getPreviewShift(previewMove.fromIndex, previewMove.toIndex, index) ?? undefined)
                : undefined
            }
            onDragOver={(e) => {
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
            }}
            onDrop={(e) => {
              e.preventDefault()
              const sourceIndex = getDragSourceNumber(e.dataTransfer, draggingIndex)
              if (sourceIndex == null) return
              const pendingDrop =
                dropTargetRef.current?.sourceIndex === sourceIndex ? dropTargetRef.current : null
              if (pendingDrop) {
                commitPendingDrop()
                return
              }
              if (!pendingDrop && sourceIndex === index) return
              if (dragCleanupTimeoutRef.current != null) {
                window.clearTimeout(dragCleanupTimeoutRef.current)
                dragCleanupTimeoutRef.current = null
              }
              if (reorderTransitionTimeoutRef.current != null) {
                window.clearTimeout(reorderTransitionTimeoutRef.current)
              }
              setSuppressReorderTransition(true)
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
              reorderQueueItem(sourceIndex, toIndex)
              dragCommittedRef.current = true
              setDraggingIndex(null)
              setDraggingVideoId(null)
              setDropIndicator(null)
              setPreviewMove(null)
              dropTargetRef.current = null
              reorderTransitionTimeoutRef.current = window.setTimeout(() => {
                setSuppressReorderTransition(false)
                reorderTransitionTimeoutRef.current = null
              }, 0)
            }}
            onClick={(e) => {
              if (isVideoSurfaceExempt(e.target)) return
              play(video)
            }}
          >
            <span className={styles.position}>
              <span className={styles.positionNumber} aria-hidden="true">
                {index + 1}
              </span>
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
                draggable
                onClick={(e) => e.stopPropagation()}
                onDragStart={(e) => {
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
                    setDragPreviewImage(e.currentTarget, e.dataTransfer, e.clientX, e.clientY)
                  }
                  setDraggingIndex(index)
                  setDraggingVideoId(video.id)
                }}
                onDragEnd={(e) => {
                  e.stopPropagation()
                  cleanupDragPreviewImage()
                  commitPendingDrop()
                  dragCleanupTimeoutRef.current = window.setTimeout(() => {
                    setJustDroppedVideoId(video.id)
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
                    moveQueueItem(index - 1)
                  }
                  if (e.key === 'ArrowDown' && index < queue.length - 1) {
                    e.preventDefault()
                    moveQueueItem(index + 1)
                  }
                }}
              >
                <Icon name="drag-handle" aria-hidden />
              </button>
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
          headerClassName={styles.sectionHeader}
        >
          <div className={styles.actions}>
            <span className={styles.queueMeta}>
              {t('player.queuePosition', { current: currentPosition + 1, total: queue.length })}
            </span>
            <div className={styles.actionsButtons}>
              <button className={styles.ghostButton} onClick={() => setShowSaveDialog(true)}>
                <Icon name="save-to-playlist" aria-hidden />
                {t('player.saveQueue')}
              </button>
              <button className={styles.ghostButton} onClick={clearQueue}>
                {t('player.clearQueue')}
              </button>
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
        <QueuePlaylistSelectorDialog queue={queue} onClose={() => setShowSaveDialog(false)} />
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
