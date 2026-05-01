import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import type { Channel } from '@shared/schemas/channel.schema'
import { useChannelByYoutubeId, useUpdateChannel } from '@/api/channels'
import { useFeedVideos, useHideVideo } from '@/api/feed'
import { usePlaylists, useAddVideoToPlaylist } from '@/api/playlists'
import { useSettings } from '@/api/settings'
import { usePlayerStore } from '@/stores/player-store'
import { useToastStore } from '@/stores/toast-store'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { Icon } from '@/components/ui/icon/Icon'
import { PlaylistSelectorDialog } from '@/features/playlists/dialogs/PlaylistSelectorDialog'
import { FeedSkeleton } from '@/components/skeleton/feed/FeedSkeleton'
import { FeedGrid } from '@/features/feed/feed-grid/FeedGrid'
import { Pagination } from '@/features/feed/pagination/Pagination'
import { ApiError } from '@/lib/api'
import { EditChannelDialog } from '@/features/settings/channels/dialogs/EditChannelDialog'
import { DeleteChannelDialog } from '@/features/settings/channels/dialogs/DeleteChannelDialog'
import { ChannelFiltersDialog } from '@/features/settings/channels/dialogs/ChannelFiltersDialog'
import styles from './ChannelPage.module.css'

const DEFAULT_LIMIT = 30 as const

interface MenuState {
  video: Video
  anchor: HTMLElement
}

interface ChannelPageProps {
  sidebarOpen?: boolean
}

export function ChannelPage({ sidebarOpen = true }: ChannelPageProps) {
  const { t } = useTranslation()
  const params = useParams<{ id: string }>()
  const youtubeChannelId = params.id ?? null

  const [page, setPage] = useState(1)

  useEffect(() => {
    setPage(1)
  }, [youtubeChannelId])
  const [menu, setMenu] = useState<MenuState | null>(null)
  const [saveToPlaylistVideo, setSaveToPlaylistVideo] = useState<Video | null>(null)
  const [showChannelMenu, setShowChannelMenu] = useState(false)
  const [editingChannel, setEditingChannel] = useState<Channel | null>(null)
  const [deletingChannel, setDeletingChannel] = useState<Channel | null>(null)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const channelMenuRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (showChannelMenu) {
      const first = menuRef.current?.querySelector<HTMLButtonElement>('button')
      first?.focus()
    }
  }, [showChannelMenu])

  const play = usePlayerStore((s) => s.play)
  const addToQueue = usePlayerStore((s) => s.addToQueue)
  const push = useToastStore((s) => s.push)

  const { mutate: updateChannel } = useUpdateChannel()
  const { mutate: hideVideo } = useHideVideo()
  const { data: playlists = [] } = usePlaylists()
  const { mutate: addVideoToPlaylist } = useAddVideoToPlaylist()
  const { data: settings } = useSettings()
  const limit = settings?.videosPerPage ?? DEFAULT_LIMIT

  const { data: channel } = useChannelByYoutubeId(youtubeChannelId)
  const { data, isLoading, error } = useFeedVideos(
    {
      page,
      limit,
      channelId: channel?.id,
    },
    { enabled: channel !== undefined },
  )

  useEffect(() => {
    if (!error) return
    push(t('channelPage.loadError'), 'error')
  }, [error, push, t])

  const handleToggleMute = useCallback(() => {
    if (!channel) return
    const nextMuted = !channel.muted
    updateChannel(
      { id: channel.id, muted: nextMuted },
      {
        onSuccess: (data) => {
          push(
            nextMuted
              ? t('toast.channelMuted', { name: data.name })
              : t('toast.channelUnmuted', { name: data.name }),
          )
        },
      },
    )
    setShowChannelMenu(false)
  }, [channel, updateChannel, push, t])

  useEffect(() => {
    if (!showChannelMenu) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowChannelMenu(false)
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [showChannelMenu])

  useEffect(() => {
    if (!showChannelMenu) return
    const handleClickOutside = (e: MouseEvent) => {
      if (channelMenuRef.current && !channelMenuRef.current.contains(e.target as Node)) {
        setShowChannelMenu(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [showChannelMenu])

  const handlePlay = useCallback((video: Video) => play(video), [play])

  const handleHide = useCallback(
    (video: Video) =>
      hideVideo({ id: video.id, isHidden: true }, { onSuccess: () => push(t('toast.videoHidden')) }),
    [hideVideo, push, t],
  )

  const handleWatchLater = useCallback(
    (video: Video) => {
      const watchLater = playlists.find((p) => p.type === 'WATCH_LATER')
      if (!watchLater) {
        push(t('common.error'), 'error')
        return
      }
      addVideoToPlaylist(
        { playlistSlug: watchLater.slug, videoId: video.id },
        {
          onSuccess: () =>
            push(t('toast.addedToWatchLater'), 'success', video.thumbnailUrl ?? undefined),
          onError: (error: Error) => {
            if (error instanceof ApiError && error.status === 409) {
              push(t('toast.alreadyInWatchLater'), 'success', video.thumbnailUrl ?? undefined)
            } else {
              push(t('common.error'), 'error')
            }
          },
        },
      )
    },
    [playlists, addVideoToPlaylist, push, t],
  )

  const handleAddToQueue = useCallback(
    (video: Video) => {
      addToQueue(video)
      push(t('toast.addedToQueue'))
    },
    [addToQueue, push, t],
  )

  const handleSaveToPlaylist = useCallback((video: Video) => {
    setSaveToPlaylistVideo(video)
  }, [])

  const handleContextMenu = useCallback((video: Video, anchor: HTMLElement) => {
    setMenu({ video, anchor })
  }, [])

  const menuItems = useMemo<ContextMenuEntry[]>(
    () =>
      menu
        ? [
            {
              icon: <Icon name="queue-add" aria-hidden />,
              label: t('feed.contextMenu.addToQueue'),
              onClick: () => {
                addToQueue(menu.video)
                push(t('toast.addedToQueue'))
              },
            },
            {
              icon: <Icon name="watch-later" aria-hidden />,
              label: t('feed.contextMenu.watchLater'),
              onClick: () => handleWatchLater(menu.video),
            },
            {
              icon: <Icon name="save-to-playlist" aria-hidden />,
              label: t('feed.contextMenu.saveToPlaylist'),
              onClick: () => handleSaveToPlaylist(menu.video),
            },
            { separator: true as const },
            {
              icon: <Icon name="hide" aria-hidden />,
              label: t('feed.contextMenu.hideVideo'),
              onClick: () => handleHide(menu.video),
            },
          ]
        : [],
    [menu, addToQueue, handleWatchLater, handleSaveToPlaylist, handleHide, t],
  )

  if (!youtubeChannelId) return null

  const avatarUrl = channel?.avatarUrl?.startsWith('https://') ? channel.avatarUrl : null

  return (
    <div className={sidebarOpen ? styles.containerWithMenu : styles.container}>
      <div className={styles.header}>
        {avatarUrl ? (
          <img
            className={styles.avatar}
            src={avatarUrl}
            alt={t('channelPage.avatarAlt', { name: channel?.name ?? '' })}
          />
        ) : (
          <div className={styles.avatarInitial} aria-hidden="true">
            {channel?.name?.charAt(0).toUpperCase() ?? ''}
          </div>
        )}
        <div>
          <div className={styles.channelName}>{channel?.name ?? ''}</div>
          <div className={styles.videoCount}>
            {t('channelPage.videoCount', { count: data?.total ?? 0 })}
          </div>
        </div>
        {channel && (
          <div className={styles.headerActions}>
            <a
              className={styles.iconButton}
              href={`https://www.youtube.com/channel/${youtubeChannelId}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t('channelPage.openOnYoutube')}
            >
              <Icon name="subscriptions" aria-hidden />
            </a>
            <div className={styles.menuContainer} ref={channelMenuRef}>
              <button
                type="button"
                className={styles.iconButton}
                aria-label={t('channelPage.actions')}
                aria-haspopup="true"
                aria-expanded={showChannelMenu}
                onClick={() => setShowChannelMenu((v) => !v)}
              >
                <Icon name="more-vert" aria-hidden />
              </button>
              {showChannelMenu && (
                <div className={styles.menu} ref={menuRef}>
                  <button
                    type="button"
                    className={styles.menuItem}
                    onClick={handleToggleMute}
                  >
                    {channel.muted ? t('channelPage.unmuteButton') : t('channelPage.muteButton')}
                  </button>
                  <button
                    type="button"
                    className={styles.menuItem}
                    onClick={() => { setFiltersOpen(true); setShowChannelMenu(false) }}
                  >
                    {t('channelPage.filtersButton')}
                  </button>
                  <button
                    type="button"
                    className={styles.menuItem}
                    onClick={() => { setEditingChannel(channel); setShowChannelMenu(false) }}
                  >
                    {t('channelPage.editButton')}
                  </button>
                  <button
                    type="button"
                    className={`${styles.menuItem} ${styles.menuItemDanger}`}
                    onClick={() => { setDeletingChannel(channel); setShowChannelMenu(false) }}
                  >
                    {t('channelPage.deleteButton')}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {isLoading && <FeedSkeleton />}

      {!isLoading && !error && data && data.videos.length === 0 && (
        <p className={styles.emptyState}>{t('channelPage.emptyState')}</p>
      )}

      {!error && data && data.videos.length > 0 && (
        <>
          <FeedGrid
            videos={data.videos}
            activeVideoId={menu?.video.id ?? null}
            onPlay={handlePlay}
            onHide={handleHide}
            onWatchLater={handleWatchLater}
            onAddToQueue={handleAddToQueue}
            onContextMenu={handleContextMenu}
          />
          <Pagination page={data.page} totalPages={data.totalPages} onPageChange={setPage} />
        </>
      )}

      {menu && (
        <ContextMenu anchor={menu.anchor} items={menuItems} onClose={() => setMenu(null)} />
      )}

      {saveToPlaylistVideo && (
        <PlaylistSelectorDialog
          videoId={saveToPlaylistVideo.id}
          videoTitle={saveToPlaylistVideo.title}
          videoThumbnailUrl={saveToPlaylistVideo.thumbnailUrl ?? undefined}
          onClose={() => setSaveToPlaylistVideo(null)}
        />
      )}

      {editingChannel && (
        <EditChannelDialog channel={editingChannel} onClose={() => setEditingChannel(null)} />
      )}

      {deletingChannel && (
        <DeleteChannelDialog channel={deletingChannel} onClose={() => setDeletingChannel(null)} />
      )}

      {filtersOpen && channel && (
        <ChannelFiltersDialog channel={channel} onClose={() => setFiltersOpen(false)} />
      )}
    </div>
  )
}
