import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import type { Channel } from '@shared/schemas/channel.schema'
import { useChannelByYoutubeId, useRefreshChannelMetadata, useUpdateChannel } from '@/api/channels'
import { useFeedVideos, useHideVideo } from '@/api/feed'
import { useAddVideoToPlaylist, usePlaylists } from '@/api/playlists'
import { useSettings } from '@/api/settings'
import { usePlayerStore } from '@/stores/player-store'
import { useToastStore } from '@/stores/toast-store'
import { useSearchStore } from '@/stores/search-store'
import { useDebounce } from '@/hooks/use-debounce'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { Icon } from '@/components/ui/icon/Icon'
import { PlaylistSelectorDialog } from '@/features/playlists/dialogs/PlaylistSelectorDialog'
import { FeedSkeleton } from '@/components/skeleton/feed/FeedSkeleton'
import { FeedGrid } from '@/features/feed/feed-grid/FeedGrid'
import { Pagination } from '@/features/feed/pagination/Pagination'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { ApiError } from '@/lib/api'
import { EditChannelDialog } from '@/features/settings/channels/dialogs/EditChannelDialog'
import { DeleteChannelDialog } from '@/features/settings/channels/dialogs/DeleteChannelDialog'
import { ChannelFiltersDialog } from '@/features/settings/channels/dialogs/ChannelFiltersDialog'
import { useSetSearchPlaceholder } from '@/hooks/use-search-placeholder'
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
  const searchQuery = useSearchStore((s) => s.searchQuery)
  const debouncedSearch = useDebounce(searchQuery, 300)

  useEffect(() => {
    setPage(1)
  }, [youtubeChannelId])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch])
  const [menu, setMenu] = useState<MenuState | null>(null)
  const [saveToPlaylistVideo, setSaveToPlaylistVideo] = useState<Video | null>(null)
  const [channelMenuAnchor, setChannelMenuAnchor] = useState<HTMLElement | null>(null)
  const [editingChannel, setEditingChannel] = useState<Channel | null>(null)
  const [deletingChannel, setDeletingChannel] = useState<Channel | null>(null)
  const [filtersOpen, setFiltersOpen] = useState(false)

  const play = usePlayerStore((s) => s.play)
  const addToQueue = usePlayerStore((s) => s.addToQueue)
  const push = useToastStore((s) => s.push)

  const { mutate: updateChannel } = useUpdateChannel()
  const { mutate: refreshChannelMetadata, isPending: isRefreshingMetadata } =
    useRefreshChannelMetadata()
  const { mutate: hideVideo } = useHideVideo()
  const { data: playlists = [] } = usePlaylists()
  const { mutate: addVideoToPlaylist } = useAddVideoToPlaylist()
  const { data: settings } = useSettings()
  const limit = settings?.videosPerPage ?? DEFAULT_LIMIT

  const { data: channel } = useChannelByYoutubeId(youtubeChannelId)
  useSetSearchPlaceholder(
    channel?.name ? t('channelPage.searchPlaceholder', { name: channel.name }) : undefined,
  )
  const { data, isLoading, error } = useFeedVideos(
    {
      page,
      limit,
      channelId: channel?.id,
      q: debouncedSearch || undefined,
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
  }, [channel, updateChannel, push, t])

  const handleRefreshMetadata = useCallback(() => {
    if (!channel) return
    refreshChannelMetadata(channel.id, {
      onSuccess: () => push(t('channelPage.refreshMetadataSuccess')),
      onError: () => push(t('channelPage.refreshMetadataError'), 'error'),
    })
  }, [channel, refreshChannelMetadata, push, t])

  const handlePlay = useCallback((video: Video) => play(video), [play])

  const handleHide = useCallback(
    (video: Video) =>
      hideVideo(
        { id: video.id, isHidden: true },
        { onSuccess: () => push(t('toast.videoHidden')) },
      ),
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

  const channelMenuItems = useMemo<ContextMenuEntry[]>(
    () =>
      channel
        ? [
            {
              icon: (
                <Icon name={channel.muted ? 'notifications' : 'notifications-off'} aria-hidden />
              ),
              label: channel.muted ? t('channelPage.unmuteButton') : t('channelPage.muteButton'),
              onClick: handleToggleMute,
            },
            {
              icon: <Icon name="refresh" spinning={isRefreshingMetadata} aria-hidden />,
              label: isRefreshingMetadata
                ? t('channelPage.refreshMetadataLoading')
                : t('channelPage.refreshMetadataButton'),
              onClick: handleRefreshMetadata,
              disabled: isRefreshingMetadata,
            },
            {
              icon: <Icon name="tune" aria-hidden />,
              label: t('channelPage.filtersButton'),
              onClick: () => setFiltersOpen(true),
            },
            {
              icon: <Icon name="edit" aria-hidden />,
              label: t('channelPage.editButton'),
              onClick: () => setEditingChannel(channel),
            },
            { separator: true as const },
            {
              icon: <Icon name="delete" aria-hidden />,
              label: t('channelPage.deleteButton'),
              onClick: () => setDeletingChannel(channel),
            },
          ]
        : [],
    [channel, handleToggleMute, handleRefreshMetadata, isRefreshingMetadata, t],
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
              className={styles.iconLink}
              href={`https://www.youtube.com/channel/${youtubeChannelId}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t('channelPage.openOnYoutube')}
              title={t('channelPage.openOnYoutube')}
            >
              <Icon name="external-link" aria-hidden />
            </a>
            <IconButton
              icon="more-vert"
              label={t('channelPage.actions')}
              aria-haspopup="true"
              aria-expanded={channelMenuAnchor !== null}
              onClick={(e) => setChannelMenuAnchor(e.currentTarget)}
            />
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
            highlightQuery={debouncedSearch || undefined}
          />
          <Pagination page={data.page} totalPages={data.totalPages} onPageChange={setPage} />
        </>
      )}

      {menu && <ContextMenu anchor={menu.anchor} items={menuItems} onClose={() => setMenu(null)} />}

      {channelMenuAnchor && (
        <ContextMenu
          anchor={channelMenuAnchor}
          items={channelMenuItems}
          onClose={() => setChannelMenuAnchor(null)}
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
