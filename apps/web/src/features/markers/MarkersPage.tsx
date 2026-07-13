import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { MarkerWithVideo } from '@shared/schemas/marker.schema'
import { useCreateMarker, useDeleteMarker, useMarkersWithVideos } from '@/api/markers'
import { MarkerDialog } from '@/features/player/markers/MarkerDialog'
import { usePlayerStore } from '@/stores/player-store'
import { HIDE_TOAST_DURATION, useToastStore } from '@/stores/toast-store'
import { useSearchStore } from '@/stores/search-store'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { useInfiniteScroll } from '@/hooks/use-infinite-scroll'
import { useSetSearchPlaceholder } from '@/hooks/use-search-placeholder'
import { SubscribeConfirmDialog } from '@/features/player/subscribe-confirm-dialog/SubscribeConfirmDialog'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { createVideoContextMenuItems } from '@/components/ui/context-menu/video-context-menu'
import { DropdownSelect } from '@/components/ui/dropdown-select/DropdownSelect'
import { EmptyState } from '@/components/ui/empty-state/EmptyState'
import { NowPlayingOverlay } from '@/features/player/now-playing-overlay/NowPlayingOverlay'
import { usePlaylistSelectorDialog } from '@/hooks/use-playlist-selector-dialog'
import { VideoListItem } from '@/components/ui/video-list-item/VideoListItem'
import { PlaylistViewSkeleton } from '@/components/skeleton/playlist/PlaylistViewSkeleton'
import { formatTimecode } from '@/lib/format-duration'
import { PageContainer } from '@/components/layout/page-container/PageContainer'
import styles from './MarkersPage.module.css'

type SortBy = 'recent' | 'video-az' | 'marker-az'

interface MarkersPageProps {
  sidebarOpen?: boolean
}

export function MarkersPage({ sidebarOpen = true }: MarkersPageProps) {
  const { t } = useTranslation()
  useSetSearchPlaceholder(t('markersPage.searchPlaceholder'))
  const searchQuery = useSearchStore((s) => s.searchQuery)
  const [sortBy, setSortBy] = useState<SortBy>('recent')
  const {
    markers = [],
    isLoading,
    error,
    fetchNextPage,
    hasNextPage = false,
    isFetchingNextPage = false,
    total,
  } = useMarkersWithVideos({ q: searchQuery.trim() || undefined, sortBy })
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

  const menuItems = useMemo<ContextMenuEntry[]>(() => {
    const marker = menu.data

    if (!marker) return []

    return [
      ...createVideoContextMenuItems(marker.video, t, [
        {
          type: 'addToQueue',
          label: t('markersPage.contextMenu.addToQueue'),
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

  return (
    <PageContainer sidebarOpen={sidebarOpen} variant="fill" mobileFlushTop>
      <div className={styles.pageHeader}>
        <h1 className={styles.title}>
          {t('markersPage.title')}
          {total !== undefined && <span className={styles.count}>({total})</span>}
        </h1>
      </div>

      <div className={styles.toolbar}>
        <DropdownSelect
          value={sortBy}
          options={[
            { value: 'recent', label: t('markersPage.sort.recent') },
            { value: 'video-az', label: t('markersPage.sort.video-az') },
            { value: 'marker-az', label: t('markersPage.sort.marker-az') },
          ]}
          onChange={setSortBy}
          ariaLabel={t('markersPage.sortAriaLabel')}
        />
      </div>

      {markers.length === 0 &&
        (isLoading || error ? (
          <PlaylistViewSkeleton withSidePanel={false} />
        ) : (
          <EmptyState
            icon="marker"
            title={searchQuery.trim() ? t('markersPage.noResults') : t('markersPage.emptyState')}
            description={searchQuery.trim() ? undefined : t('markersPage.emptyStateDescription')}
          />
        ))}

      {markers.length > 0 && (
        <>
          <ul className={styles.videoList} aria-label={t('markersPage.title')}>
            {markers.map((marker) => (
              <li key={marker.id} className={styles.videoItem}>
                <VideoListItem
                  className={styles.videoItemContent}
                  video={marker.video}
                  onPlay={() => handleMarkerClick(marker)}
                  playButtonLabel={t('markersPage.playVideoAriaLabel', {
                    title: marker.video.title,
                  })}
                  menuButtonLabel={t('markersPage.videoOptionsAriaLabel', {
                    title: marker.video.title,
                  })}
                  onMenuClick={(_video, anchor) => handleContextMenu(marker, anchor)}
                  onNavigateToChannel={navigateToChannel}
                  surfacePlayable
                  stopPropagation
                  thumbnailAlt={marker.video.title}
                  aboveTitle={
                    <span className={styles.markerRow}>
                      <span className={styles.timecode}>{formatTimecode(marker.position)}</span>
                      {marker.note && <span className={styles.markerTitle}>{marker.note}</span>}
                    </span>
                  }
                  overlay={
                    currentVideoId === marker.video.id ? (
                      <NowPlayingOverlay isPlaying={isPlaying} />
                    ) : null
                  }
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
    </PageContainer>
  )
}
