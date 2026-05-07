import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import type { Video } from '@shared/schemas/video.schema'
import { usePlayerStore } from '@/stores/player-store'
import { useToastStore } from '@/stores/toast-store'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check'
import { Icon } from '@/components/ui/icon/Icon'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { QueuePlaylistSelectorDialog } from '@/features/playlists/dialogs/QueuePlaylistSelectorDialog'
import { SubscribeConfirmDialog } from '@/components/ui/subscribe-confirm-dialog/SubscribeConfirmDialog'
import { CollapsibleSection } from '@/components/ui/collapsible-section/CollapsibleSection'
import styles from './QueuePanel.module.css'

interface QueuePanelProps {
  onWatchLater: (video: Video) => void
  onSaveToPlaylist: (video: Video) => void
  defaultExpanded?: boolean
}

function getDropIndex(fromIndex: number, targetIndex: number, placeAfter: boolean) {
  if (fromIndex < targetIndex) return placeAfter ? targetIndex : targetIndex - 1
  if (fromIndex > targetIndex) return placeAfter ? targetIndex + 1 : targetIndex
  return targetIndex
}

function shouldDropAfter(fromIndex: number, targetIndex: number, rect: DOMRect, clientY: number) {
  if (rect.height > 0) return clientY > rect.top + rect.height / 2
  return fromIndex < targetIndex
}

export function QueuePanel({ onWatchLater, onSaveToPlaylist, defaultExpanded }: QueuePanelProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const { navigateToChannel, pendingChannel, clearPendingChannel } =
    useChannelNavigateWithSubscribeCheck()

  const [menu, setMenu] = useState<{ video: Video; anchor: HTMLElement } | null>(null)
  const [showSaveDialog, setShowSaveDialog] = useState(false)
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null)
  const [justDroppedIndex, setJustDroppedIndex] = useState<number | null>(null)
  const [dropIndicator, setDropIndicator] = useState<{
    index: number
    position: 'before' | 'after'
  } | null>(null)
  const [pendingFocusVideoId, setPendingFocusVideoId] = useState<number | null>(null)
  const handleRefs = useRef<Record<number, HTMLButtonElement | null>>({})

  const { queue, currentPosition, play, removeFromQueue, clearQueue, reorderQueueItem } =
    usePlayerStore(
      useShallow((s) => ({
        queue: s.queue,
        currentPosition: s.currentPosition,
        play: s.play,
        removeFromQueue: s.removeFromQueue,
        clearQueue: s.clearQueue,
        reorderQueueItem: s.reorderQueueItem,
      })),
    )

  useEffect(() => {
    if (pendingFocusVideoId == null) return
    handleRefs.current[pendingFocusVideoId]?.focus()
    setPendingFocusVideoId(null)
  }, [pendingFocusVideoId, queue])

  const menuItems = useMemo<ContextMenuEntry[]>(
    () =>
      menu
        ? [
            {
              icon: <Icon name="watch-later" aria-hidden />,
              label: t('feed.contextMenu.watchLater'),
              onClick: () => onWatchLater(menu.video),
            },
            {
              icon: <Icon name="save-to-playlist" aria-hidden />,
              label: t('feed.contextMenu.saveToPlaylist'),
              onClick: () => onSaveToPlaylist(menu.video),
            },
            { separator: true as const },
            {
              icon: <Icon name="delete" aria-hidden />,
              label: t('player.removeFromQueue'),
              onClick: () => {
                removeFromQueue(menu.video.id)
                push(t('toast.removedFromQueue'))
              },
            },
          ]
        : [],
    [menu, onWatchLater, onSaveToPlaylist, removeFromQueue, push, t],
  )

  if (queue.length <= 1) return null

  return (
    <>
      <CollapsibleSection
        title={t('player.queue')}
        titleMeta={t('player.queuePosition', { current: currentPosition + 1, total: queue.length })}
        defaultExpanded={defaultExpanded}
      >
        <div className={styles.actions}>
          <button className={styles.ghostButton} onClick={() => setShowSaveDialog(true)}>
            <Icon name="save-to-playlist" aria-hidden />
            {t('player.saveQueue')}
          </button>
          <button className={styles.ghostButton} onClick={clearQueue}>
            {t('player.clearQueue')}
          </button>
        </div>

        <ul role="list" className={styles.list}>
          {queue.map((video, index) => {
            const isActive = index === currentPosition
            const moveQueueItem = (targetIndex: number) => {
              reorderQueueItem(index, targetIndex)
              setPendingFocusVideoId(video.id)
            }
            return (
              <li
                key={video.id}
                className={`${styles.item}${isActive ? ` ${styles.itemActive}` : ''}${draggingIndex === index ? ` ${styles.itemDragging}` : ''}${justDroppedIndex === index ? ` ${styles.itemDropped}` : ''}`}
                aria-current={isActive ? 'true' : undefined}
                data-drop-position={
                  dropIndicator?.index === index ? dropIndicator.position : undefined
                }
                draggable
                onDragStart={(e) => {
                  if (e.dataTransfer) {
                    e.dataTransfer.effectAllowed = 'move'
                    e.dataTransfer.setData('text/plain', String(index))
                  }
                  setDraggingIndex(index)
                }}
                onDragEnd={() => {
                  setJustDroppedIndex(index)
                  setDraggingIndex(null)
                  setDropIndicator(null)
                  setTimeout(() => setJustDroppedIndex(null), 300)
                }}
                onDragOver={(e) => {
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
                }}
                onDragLeave={() => {
                  setDropIndicator((current) => (current?.index === index ? null : current))
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  if (draggingIndex == null) return
                  const placeAfter = shouldDropAfter(
                    draggingIndex,
                    index,
                    e.currentTarget.getBoundingClientRect(),
                    e.clientY,
                  )
                  reorderQueueItem(draggingIndex, getDropIndex(draggingIndex, index, placeAfter))
                  setDraggingIndex(null)
                  setDropIndicator(null)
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

                {video.thumbnailUrl ? (
                  <img
                    className={styles.thumbnail}
                    src={video.thumbnailUrl}
                    alt={video.title}
                    loading="lazy"
                  />
                ) : (
                  <div className={styles.thumbnailPlaceholder} aria-hidden="true" />
                )}

                <div className={styles.videoInfo}>
                  <button
                    className={styles.playButton}
                    onClick={() => play(video)}
                    aria-label={t('player.playQueueVideo', { title: video.title })}
                  >
                    <span className={styles.videoTitle}>{video.title}</span>
                  </button>
                  {video.channelYoutubeId != null ? (
                    <button
                      type="button"
                      className={styles.channelName}
                      onClick={() => navigateToChannel(video.channelYoutubeId!, video.channelName)}
                    >
                      {video.channelName}
                    </button>
                  ) : video.channelYoutubeUrl ? (
                    <a
                      className={styles.channelName}
                      href={video.channelYoutubeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {video.channelName}
                    </a>
                  ) : (
                    <span className={styles.channelName}>{video.channelName}</span>
                  )}
                </div>

                <button
                  className={styles.menuButton}
                  aria-label={t('player.queueItemOptions', { title: video.title })}
                  aria-haspopup="menu"
                  aria-expanded={menu?.video.id === video.id}
                  onClick={(e) => {
                    e.stopPropagation()
                    setMenu({ video, anchor: e.currentTarget })
                  }}
                >
                  <Icon name="more-vert" aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
      </CollapsibleSection>

      {menu && <ContextMenu anchor={menu.anchor} items={menuItems} onClose={() => setMenu(null)} />}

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
