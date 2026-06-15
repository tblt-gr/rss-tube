import {
  type KeyboardEvent,
  type MouseEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import type { MarkerWithVideo } from '@shared/schemas/marker.schema'
import { useCreateMarker, useDeleteMarker, useMarkersWithVideos } from '@/api/markers'
import { MarkerDialog } from '../player/markers/MarkerDialog'
import { usePlayerStore } from '@/stores/player-store'
import { useToastStore, HIDE_TOAST_DURATION } from '@/stores/toast-store'
import { useSearchStore } from '@/stores/search-store'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { useDebounce } from '@/hooks/use-debounce'
import { useInfiniteScroll } from '@/hooks/use-infinite-scroll'
import { useSetSearchPlaceholder } from '@/hooks/use-search-placeholder'
import { SubscribeConfirmDialog } from '@/components/ui/subscribe-confirm-dialog/SubscribeConfirmDialog'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { createVideoContextMenuItems } from '@/components/ui/context-menu/video-context-menu'
import { Icon } from '@/components/ui/icon/Icon'
import { EmptyState } from '@/components/ui/empty-state/EmptyState'
import { NowPlayingOverlay } from '@/features/player/now-playing-overlay/NowPlayingOverlay'
import { IconButton } from '@/components/ui/icon-button/IconButton.js'
import { usePlaylistSelectorDialog } from '@/hooks/use-playlist-selector-dialog'
import { VideoTextContent } from '@/components/ui/video-text-content/VideoTextContent.js'
import { VideoThumbnail } from '@/components/ui/video-thumbnail/VideoThumbnail.js'
import { isVideoSurfaceExempt } from '@/lib/is-video-surface-exempt.js'
import { PlaylistViewSkeleton } from '@/components/skeleton/playlist/PlaylistViewSkeleton.js'
import styles from './MarkersPage.module.css'

type SortBy = 'recent' | 'video-az' | 'marker-az'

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
  const searchQuery = useSearchStore((s) => s.searchQuery)
  const debouncedSearch = useDebounce(searchQuery, 300)
  const [sortBy, setSortBy] = useState<SortBy>('recent')
  const [sortMenuAnchor, setSortMenuAnchor] = useState<HTMLElement | null>(null)
  const {
    markers = [],
    isLoading,
    error,
    fetchNextPage,
    hasNextPage = false,
    isFetchingNextPage = false,
    total,
  } = useMarkersWithVideos({ q: debouncedSearch.trim() || undefined, sortBy })
  const sentinelRef = useInfiniteScroll(fetchNextPage, hasNextPage, isFetchingNextPage)
  const play = usePlayerStore((s) => s.play)
  const addToQueue = usePlayerStore((s) => s.addToQueue)
  const seekTo = usePlayerStore((s) => s.seekTo)
  const currentVideoId = usePlayerStore((s) => s.currentVideo?.id)
  const isPlaying = usePlayerStore((s) => s.isPlaying)

  const push = useToastStore((s) => s.push)
  const { navigateToChannel, pendingChannel, clearPendingChannel } =
    useChannelNavigateWithSubscribeCheck()
  const { mutate: deleteMarker } = useDeleteMarker()
  const { mutate: createMarker } = useCreateMarker()
  const resetSearch = useSearchStore((s) => s.reset)
  const menu = useContextMenuState<MarkerWithVideo>()
  const [editingMarker, setEditingMarker] = useState<MarkerWithVideo | null>(null)
  const { openPlaylistSelector, playlistSelectorDialog } = usePlaylistSelectorDialog()

  useEffect(() => {
    return () => resetSearch()
  }, [resetSearch])

  const handleMarkerClick = useCallback(
    (marker: MarkerWithVideo) => {
      if (currentVideoId === marker.video.id) {
        seekTo(marker.position)
        return
      }
      play(marker.video, marker.position)
    },
    [currentVideoId, play, seekTo],
  )

  const handleContextMenu = useCallback(
    (marker: MarkerWithVideo, anchor: HTMLElement) => {
      menu.open(anchor, marker)
    },
    [menu],
  )

  const handleMarkerSurfaceClick = useCallback(
    (event: MouseEvent<HTMLElement>, marker: MarkerWithVideo) => {
      if (isVideoSurfaceExempt(event.target)) return
      handleMarkerClick(marker)
    },
    [handleMarkerClick],
  )

  const handleMarkerSurfaceKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>, marker: MarkerWithVideo) => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      if (isVideoSurfaceExempt(event.target)) return
      event.preventDefault()
      handleMarkerClick(marker)
    },
    [handleMarkerClick],
  )

  const menuItems = useMemo<ContextMenuEntry[]>(() => {
    const marker = menu.data

    if (!marker) return []

    return [
      ...createVideoContextMenuItems(marker.video, t, [
        {
          type: 'addToQueue',
          label: t('markersPage.contextMenu.addToQueue'),
          onSelect: (video) => {
            addToQueue(video)
            push(t('toast.addedToQueue'), 'success', video.thumbnailUrl ?? undefined, video.title)
          },
        },
        {
          type: 'saveToPlaylist',
          label: t('markersPage.contextMenu.saveToPlaylist'),
          onSelect: openPlaylistSelector,
        },
      ]),
      { separator: true as const },
      ...createVideoContextMenuItems(marker.video, t, [
        {
          type: 'editMarker',
          onSelect: () => setEditingMarker(marker),
        },
        {
          type: 'deleteMarker',
          tone: 'danger',
          onSelect: () => {
            deleteMarker(
              { videoId: marker.videoId, markerId: marker.id },
              {
                onSuccess: () =>
                  push(
                    t('toast.markerDeleted'),
                    'success',
                    marker.video.thumbnailUrl ?? undefined,
                    marker.video.title,
                    {
                      label: t('toast.undo'),
                      onClick: () =>
                        createMarker({
                          videoId: marker.videoId,
                          dto: { position: marker.position, note: marker.note ?? undefined },
                        }),
                    },
                    HIDE_TOAST_DURATION,
                  ),
                onError: () => push(t('common.error'), 'error'),
              },
            )
          },
        },
      ]),
    ]
  }, [menu.data, addToQueue, deleteMarker, createMarker, push, t, openPlaylistSelector])

  const sortMenuItems = useMemo<ContextMenuEntry[]>(
    () =>
      (['recent', 'video-az', 'marker-az'] as const).map((option) => ({
        label: t(`markersPage.sort.${option}`),
        role: 'menuitemradio' as const,
        checked: sortBy === option,
        onClick: () => setSortBy(option),
      })),
    [sortBy, t],
  )

  return (
    <div className={sidebarOpen ? styles.container : styles.containerNoMenu}>
      <div className={styles.pageHeader}>
        <h1 className={styles.title}>
          {t('markersPage.title')}
          {total !== undefined && <span className={styles.count}>({total})</span>}
        </h1>
      </div>

      <div className={styles.toolbar}>
        <button
          type="button"
          className={styles.sortButton}
          onClick={(e) => {
            const anchor = e.currentTarget
            setSortMenuAnchor((current) => (current === anchor ? null : anchor))
          }}
          aria-expanded={sortMenuAnchor !== null}
          aria-haspopup="menu"
          aria-label={t('markersPage.sortAriaLabel')}
        >
          {t(`markersPage.sort.${sortBy}`)}
          <Icon name="chevron-down" aria-hidden />
        </button>
      </div>

      {markers.length === 0 &&
        (isLoading || error ? (
          <PlaylistViewSkeleton withSidePanel={false} />
        ) : (
          <EmptyState
            icon="marker"
            title={
              debouncedSearch.trim() ? t('markersPage.noResults') : t('markersPage.emptyState')
            }
            description={
              debouncedSearch.trim() ? undefined : t('markersPage.emptyStateDescription')
            }
          />
        ))}

      {markers.length > 0 && (
        <>
          <ul className={styles.videoList} aria-label={t('markersPage.title')}>
            {markers.map((marker) => (
              <li
                key={marker.id}
                className={styles.videoItem}
                role="button"
                tabIndex={0}
                aria-label={t('markersPage.playVideoAriaLabel', { title: marker.video.title })}
                onClick={(event) => handleMarkerSurfaceClick(event, marker)}
                onKeyDown={(event) => handleMarkerSurfaceKeyDown(event, marker)}
              >
                <div className={styles.videoSurface}>
                  <div className={styles.thumbnailWrapper}>
                    <VideoThumbnail
                      thumbnailUrl={marker.video.thumbnailUrl}
                      title={marker.video.title}
                      onClick={() => handleMarkerClick(marker)}
                      buttonLabel={t('markersPage.playVideoAriaLabel', {
                        title: marker.video.title,
                      })}
                      overlay={
                        currentVideoId === marker.video.id ? (
                          <NowPlayingOverlay isPlaying={isPlaying} />
                        ) : null
                      }
                      duration={marker.video.duration}
                      savedPosition={marker.video.savedPosition}
                      alt={marker.video.title}
                    />
                  </div>
                  <div className={styles.videoInfo}>
                    <div className={styles.markerRow}>
                      <span className={styles.timecode}>{formatPosition(marker.position)}</span>
                      {marker.note && <span className={styles.markerTitle}>{marker.note}</span>}
                    </div>
                    <VideoTextContent
                      video={marker.video}
                      onPlay={() => handleMarkerClick(marker)}
                      onNavigateToChannel={navigateToChannel}
                      className={styles.textContent}
                      titleButtonClassName={styles.videoTitleButton}
                      titleClassName={styles.videoTitle}
                      metaClassName={styles.videoMeta}
                      stopPropagation
                    />
                  </div>
                </div>

                <IconButton
                  className={styles.menuButton}
                  label={t('markersPage.videoOptionsAriaLabel', { title: marker.video.title })}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleContextMenu(marker, e.currentTarget)
                  }}
                  icon="more-vert"
                />
              </li>
            ))}
          </ul>
          <div ref={sentinelRef} className={styles.sentinel} aria-hidden="true" />
          {isFetchingNextPage && (
            <p className={styles.loadingMore} aria-live="polite">
              {t('common.loading')}
            </p>
          )}
        </>
      )}

      {menu.anchor && (
        <ContextMenu
          anchor={menu.anchor}
          items={menuItems}
          placement="bottom-end"
          onClose={menu.close}
        />
      )}

      {sortMenuAnchor && (
        <ContextMenu
          anchor={sortMenuAnchor}
          items={sortMenuItems}
          label={t('markersPage.sortAriaLabel')}
          onClose={() => setSortMenuAnchor(null)}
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

      {editingMarker && (
        <MarkerDialog
          videoId={editingMarker.videoId}
          thumbnailUrl={editingMarker.video.thumbnailUrl ?? undefined}
          marker={editingMarker}
          onClose={() => setEditingMarker(null)}
        />
      )}
    </div>
  )
}
