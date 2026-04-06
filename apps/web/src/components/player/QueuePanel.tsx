import { useState, useRef, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import type { Video } from '@shared/schemas/video.schema'
import type { Playlist } from '@shared/schemas/playlist.schema'
import { usePlayerStore } from '@/stores/playerStore'
import { useToastStore } from '@/stores/toast.store'
import { usePlaylists, useAddVideoToPlaylist } from '@/api/playlists'
import { useClickOutside } from '@/hooks/use-click-outside'
import { Icon } from '@/components/Icon'
import { ContextMenu, type ContextMenuEntry } from '@/components/ContextMenu'
import { CollapsibleSection } from './CollapsibleSection'
import styles from './QueuePanel.module.css'

interface QueuePanelProps {
  onWatchLater: (video: Video) => void
  onSaveToPlaylist: (video: Video) => void
}

export function QueuePanel({ onWatchLater, onSaveToPlaylist }: QueuePanelProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)

  const [menu, setMenu] = useState<{ video: Video; anchor: HTMLElement } | null>(null)
  const [showSavePicker, setShowSavePicker] = useState(false)
  const savePickerRef = useRef<HTMLDivElement>(null)

  const { queue, currentPosition, play, removeFromQueue, clearQueue } = usePlayerStore(
    useShallow((s) => ({
      queue: s.queue,
      currentPosition: s.currentPosition,
      play: s.play,
      removeFromQueue: s.removeFromQueue,
      clearQueue: s.clearQueue,
    })),
  )

  const { data: playlists = [] } = usePlaylists()
  const { mutate: addVideoToPlaylist } = useAddVideoToPlaylist()

  useClickOutside(savePickerRef, showSavePicker, () => setShowSavePicker(false))

  const handleSaveToPlaylist = (playlist: Playlist) => {
    for (const v of queue) {
      addVideoToPlaylist({ playlistId: playlist.id, videoId: v.id })
    }
    push(t('toast.queueSavedToPlaylist', { name: playlist.name }))
    setShowSavePicker(false)
  }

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
      <CollapsibleSection title={t('player.queue')}>
        <div className={styles.header}>
          <span className={styles.subtitle}>
            {t('player.queuePosition', { current: currentPosition + 1, total: queue.length })}
          </span>
          <div className={styles.headerActions}>
            <div className={styles.savePickerWrapper} ref={savePickerRef}>
              <button
                className={styles.actionButton}
                onClick={() => setShowSavePicker((prev) => !prev)}
              >
                {t('player.saveQueue')}
              </button>
              {showSavePicker && (
                <div className={styles.savePicker} role="menu">
                  {playlists.map((playlist) => (
                    <button
                      key={playlist.id}
                      className={styles.savePickerItem}
                      role="menuitem"
                      onClick={() => handleSaveToPlaylist(playlist)}
                    >
                      {playlist.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {queue.length > 0 && (
              <button
                className={styles.actionButton}
                aria-label={t('player.clearQueue')}
                onClick={clearQueue}
              >
                {t('player.clearQueue')}
              </button>
            )}
          </div>
        </div>

        {queue.length === 0 ? (
          <p className={styles.empty}>{t('player.queueEmpty')}</p>
        ) : (
          <ul role="list" className={styles.list}>
            {queue.map((video, index) => {
              const isActive = index === currentPosition
              return (
                <li
                  key={video.id}
                  className={`${styles.item}${isActive ? ` ${styles.itemActive}` : ''}`}
                  aria-current={isActive ? 'true' : undefined}
                >
                  <span className={styles.position} aria-hidden="true">
                    {index + 1}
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

                  <button
                    className={styles.playButton}
                    onClick={() => play(video)}
                    aria-label={t('player.playQueueVideo', { title: video.title })}
                  >
                    <span className={styles.videoTitle}>{video.title}</span>
                    <span className={styles.channelName}>{video.channelName}</span>
                  </button>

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
        )}
      </CollapsibleSection>

      {menu && (
        <ContextMenu
          anchor={menu.anchor}
          items={menuItems}
          onClose={() => setMenu(null)}
        />
      )}
    </>
  )
}
