import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import type { MarkerWithVideo } from '@shared/schemas/marker.schema'
import { useDeleteMarker, useMarkersWithVideos } from '@/api/markers'
import { usePlayerStore } from '@/stores/player-store'
import { useToastStore } from '@/stores/toast-store'
import { useSearchStore } from '@/stores/search-store'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check'
import { useSetSearchPlaceholder } from '@/hooks/use-search-placeholder'
import { SubscribeConfirmDialog } from '@/components/ui/subscribe-confirm-dialog/SubscribeConfirmDialog'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { createVideoContextMenuItems } from '@/components/ui/context-menu/video-context-menu'
import { Icon } from '@/components/ui/icon/Icon'
import { NowPlayingOverlay } from '@/features/player/now-playing-overlay/NowPlayingOverlay'
import { PlaylistSelectorDialog } from '@/features/playlists/dialogs/PlaylistSelectorDialog.js'
import { ChannelNameLink } from '@/components/ui/channel-name-link/ChannelNameLink.js'
import { IconButton } from '@/components/ui/icon-button/IconButton.js'
import styles from './MarkersPage.module.css'

interface MenuState {
  marker: MarkerWithVideo
  anchor: HTMLElement
}

interface MarkersPageProps {
  sidebarOpen?: boolean
}

function formatPosition(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`
}

export function MarkersPage({ sidebarOpen = true }: MarkersPageProps) {
  const { t } = useTranslation()
  useSetSearchPlaceholder(t('markersPage.searchPlaceholder'))
  const { data: markers = [] } = useMarkersWithVideos()
  const play = usePlayerStore((s) => s.play)
  const addToQueue = usePlayerStore((s) => s.addToQueue)
  const seekTo = usePlayerStore((s) => s.seekTo)
  const currentVideoId = usePlayerStore((s) => s.currentVideo?.id)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const push = useToastStore((s) => s.push)
  const { navigateToChannel, pendingChannel, clearPendingChannel } =
    useChannelNavigateWithSubscribeCheck()
  const { mutate: deleteMarker } = useDeleteMarker()
  const searchQuery = useSearchStore((s) => s.searchQuery)
  const resetSearch = useSearchStore((s) => s.reset)
  const [menu, setMenu] = useState<MenuState | null>(null)
  const [saveToPlaylistVideo, setSaveToPlaylistVideo] = useState<Video | null>(null)
  const [pendingSeek, setPendingSeek] = useState<{ videoId: number; position: number } | null>(null)

  useEffect(() => {
    if (!pendingSeek) return
    if (currentVideoId === pendingSeek.videoId) {
      seekTo(pendingSeek.position)
      setPendingSeek(null)
    }
  }, [currentVideoId, pendingSeek, seekTo])

  useEffect(() => {
    return () => resetSearch()
  }, [resetSearch])

  const filteredMarkers = useMemo(() => {
    if (!searchQuery) return markers
    const q = searchQuery.toLowerCase()
    return markers.filter((m) => m.note && m.note.toLowerCase().includes(q))
  }, [markers, searchQuery])

  const handleMarkerClick = useCallback(
    (marker: MarkerWithVideo) => {
      if (currentVideoId === marker.video.id) {
        seekTo(marker.position)
        return
      }
      play(marker.video)
      setPendingSeek({ videoId: marker.video.id, position: marker.position })
    },
    [currentVideoId, play, seekTo],
  )

  const handleContextMenu = useCallback((marker: MarkerWithVideo, anchor: HTMLElement) => {
    setMenu({ marker, anchor })
  }, [])

  const menuItems = useMemo<ContextMenuEntry[]>(
    () =>
      menu
        ? [
            ...createVideoContextMenuItems(menu.marker.video, t, [
              {
                type: 'addToQueue',
                label: t('markersPage.contextMenu.addToQueue'),
                onSelect: (video) => {
                  addToQueue(video)
                  push(t('toast.addedToQueue'))
                },
              },
              {
                type: 'saveToPlaylist',
                label: t('markersPage.contextMenu.saveToPlaylist'),
                onSelect: setSaveToPlaylistVideo,
              },
            ]),
            { separator: true as const },
            ...createVideoContextMenuItems(menu.marker.video, t, [
              {
                type: 'deleteMarker',
                onSelect: () => {
                  deleteMarker(
                    { videoId: menu.marker.videoId, markerId: menu.marker.id },
                    {
                      onSuccess: () => push(t('toast.markerDeleted')),
                      onError: () => push(t('common.error'), 'error'),
                    },
                  )
                },
              },
            ]),
          ]
        : [],
    [menu, addToQueue, deleteMarker, push, t, setSaveToPlaylistVideo],
  )

  return (
    <div className={sidebarOpen ? styles.container : styles.containerNoMenu}>
      {markers.length === 0 && (
        <div className={styles.emptyState}>
          <Icon name="marker" aria-hidden />
          <span>{t('markersPage.emptyState')}</span>
        </div>
      )}

      {markers.length > 0 && filteredMarkers.length === 0 && (
        <div className={styles.emptyState}>
          <span>{t('markersPage.noResults')}</span>
        </div>
      )}

      {filteredMarkers.length > 0 && (
        <ul className={styles.videoList} aria-label={t('markersPage.title')}>
          {filteredMarkers.map((marker) => (
            <li key={marker.id} className={styles.videoItem}>
              <button
                type="button"
                className={styles.videoButton}
                aria-label={t('markersPage.playVideoAriaLabel', { title: marker.video.title })}
                onClick={() => handleMarkerClick(marker)}
              >
                <span className={styles.thumbnailWrapper}>
                  {marker.video.thumbnailUrl ? (
                    <img
                      className={styles.thumbnail}
                      src={marker.video.thumbnailUrl}
                      alt={marker.video.title}
                      loading="lazy"
                    />
                  ) : (
                    <span className={styles.thumbnail} />
                  )}
                  {currentVideoId === marker.video.id && (
                    <NowPlayingOverlay isPlaying={isPlaying} />
                  )}
                </span>
              </button>

              <div className={styles.videoInfo}>
                <button
                  type="button"
                  className={styles.markerRow}
                  aria-label={t('markersPage.playVideoAriaLabel', { title: marker.video.title })}
                  onClick={() => handleMarkerClick(marker)}
                >
                  <span className={styles.timecode}>{formatPosition(marker.position)}</span>
                  {marker.note && <span className={styles.markerTitle}>{marker.note}</span>}
                </button>
                <div className={styles.subInfo}>
                  <button
                    type="button"
                    className={styles.videoTitle}
                    onClick={() => handleMarkerClick(marker)}
                  >
                    {marker.video.title}
                  </button>
                  <ChannelNameLink
                    channelName={marker.video.channelName}
                    channelYoutubeId={marker.video.channelYoutubeId}
                    channelYoutubeUrl={marker.video.channelYoutubeUrl}
                    onNavigate={navigateToChannel}
                  />
                </div>
              </div>

              <IconButton
                label={t('markersPage.videoOptionsAriaLabel', { title: marker.video.title })}
                onClick={(e) => handleContextMenu(marker, e.currentTarget)}
                icon="more-vert"
              />
            </li>
          ))}
        </ul>
      )}

      {menu && <ContextMenu anchor={menu.anchor} items={menuItems} onClose={() => setMenu(null)} />}

      {saveToPlaylistVideo && (
        <PlaylistSelectorDialog
          videoId={saveToPlaylistVideo.id}
          videoTitle={saveToPlaylistVideo.title}
          videoThumbnailUrl={saveToPlaylistVideo.thumbnailUrl ?? undefined}
          onClose={() => setSaveToPlaylistVideo(null)}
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
