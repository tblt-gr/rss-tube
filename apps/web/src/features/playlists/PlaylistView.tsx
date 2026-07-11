import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import {
  playlistDetailQueryOptions,
  playlistPageQueryOptions,
  useInfinitePlaylist,
} from '@/api/playlists'
import { usePlayerStore } from '@/stores/player-store'
import { useToastStore } from '@/stores/toast-store'
import { shuffleArray } from '@/lib/shuffle-array'
import { DropdownSelect } from '@/components/ui/dropdown-select/DropdownSelect'
import { getPlaylistDisplayName } from '@/lib/playlist-display-name'
import { WATCH_LATER_SLUG, LIKES_SLUG } from '@/lib/constants'
import { PlaylistViewSkeleton } from '@/components/skeleton/playlist/PlaylistViewSkeleton'
import { useSetSearchPlaceholder } from '@/hooks/use-search-placeholder'
import { EmptyState } from '@/components/ui/empty-state/EmptyState'
import { PlaylistVideoList } from '@/features/playlists/PlaylistVideoList'
import { PlaylistSidePanel } from '@/features/playlists/PlaylistSidePanel'
import { PageContainer } from '@/components/layout/page-container/PageContainer'
import styles from './PlaylistView.module.css'

export type SortOrder =
  | 'position'
  | 'dateAddedNewest'
  | 'dateAddedOldest'
  | 'publishedNewest'
  | 'publishedOldest'
  | 'mostPopular'

interface PlaylistViewProps {
  sidebarOpen?: boolean
}

export function PlaylistView({ sidebarOpen = true }: PlaylistViewProps) {
  const { t } = useTranslation()
  const { slug } = useParams<{ slug: string }>()
  const queryClient = useQueryClient()
  const play = usePlayerStore((s) => s.play)
  const setQueue = usePlayerStore((s) => s.setQueue)
  const push = useToastStore((s) => s.push)
  const [sortOrder, setSortOrder] = useState<SortOrder>('dateAddedNewest')
  const [isFetchingAll, setIsFetchingAll] = useState(false)
  const queueBuiltRef = useRef<{ slug: string; sort: SortOrder | null } | null>(null)
  const firstVideoThumbnailRef = useRef<string | null>(null)
  const thumbnailSlugRef = useRef(slug)
  const displayNameRef = useRef('')

  const { videos, playlist, isLoading, error } = useInfinitePlaylist(slug ?? null, {
    sort: sortOrder,
  })

  if (thumbnailSlugRef.current !== slug) {
    thumbnailSlugRef.current = slug
    firstVideoThumbnailRef.current = null
  }
  const currentFirstThumbnail = videos[0]?.video.thumbnailUrl ?? null
  if (currentFirstThumbnail !== null && sortOrder === 'dateAddedNewest') {
    firstVideoThumbnailRef.current = currentFirstThumbnail
  }

  const isWatchLater = playlist?.type === 'WATCH_LATER'
  const isLikes = playlist?.type === 'LIKES'
  const isProtected = isWatchLater || isLikes
  const isProtectedSlug = slug === WATCH_LATER_SLUG || slug === LIKES_SLUG
  const displayName = playlist ? getPlaylistDisplayName(playlist, t) : ''
  displayNameRef.current = displayName

  const sidePanelPlaylist = useMemo(
    () =>
      playlist
        ? {
            slug: playlist.slug,
            thumbnailUrl: playlist.thumbnailUrl,
            videoCount: playlist.videoCount,
            updatedAt: playlist.updatedAt,
          }
        : null,
    [playlist?.slug, playlist?.thumbnailUrl, playlist?.videoCount, playlist?.updatedAt],
  )
  useSetSearchPlaceholder(
    displayName ? t('playlistView.searchPlaceholder', { name: displayName }) : undefined,
  )

  useEffect(() => {
    if (!error) return
    push(t('playlistView.loadError'), 'error')
  }, [error, push, t])

  const handlePlayAll = useCallback(async () => {
    if (!slug || (playlist?.videoCount ?? 0) === 0) return
    setIsFetchingAll(true)
    try {
      const firstPage = await queryClient.fetchQuery(
        playlistPageQueryOptions(slug, { sort: sortOrder, page: 1 }),
      )
      if (firstPage.videos.length === 0) return
      const allVideos = firstPage.videos.map((item) => item.video)
      setQueue(allVideos, displayNameRef.current, slug, {
        sort: sortOrder,
        page: 1,
        hasMore: firstPage.page < firstPage.totalPages,
        total: firstPage.total,
      })
      queueBuiltRef.current = { slug, sort: sortOrder }
      play(allVideos[0])
    } catch {
      push(t('common.error'), 'error')
    } finally {
      setIsFetchingAll(false)
    }
  }, [slug, playlist?.videoCount, queryClient, sortOrder, setQueue, play, push, t])

  const handleShuffle = useCallback(async () => {
    if (!slug || (playlist?.videoCount ?? 0) === 0) return
    setIsFetchingAll(true)
    try {
      const full = await queryClient.fetchQuery(playlistDetailQueryOptions(slug))
      if (full.videos.length === 0) return
      const shuffled = shuffleArray(full.videos)
      const allVideos = shuffled.map((item) => item.video)
      setQueue(allVideos, displayNameRef.current, slug)
      queueBuiltRef.current = { slug, sort: null }
      play(allVideos[0])
    } catch {
      push(t('common.error'), 'error')
    } finally {
      setIsFetchingAll(false)
    }
  }, [slug, playlist?.videoCount, queryClient, setQueue, play, push, t])

  return (
    <PageContainer sidebarOpen={sidebarOpen} variant="fill" mobileFlushTop mobileFlushSides>
      {(isLoading || error) && <PlaylistViewSkeleton isProtected={isProtectedSlug} />}

      {!error && playlist && (
        <div className={styles.layout}>
          {sidePanelPlaylist && (
            <PlaylistSidePanel
              playlist={sidePanelPlaylist}
              displayName={displayName}
              firstVideoThumbnail={firstVideoThumbnailRef.current}
              isProtected={isProtected}
              isFetchingAll={isFetchingAll}
              onPlayAll={handlePlayAll}
              onShuffle={handleShuffle}
            />
          )}

          <div className={styles.content}>
            <div className={styles.sortBar}>
              <DropdownSelect
                value={sortOrder}
                options={[
                  { value: 'position', label: t('playlistView.sort.position') },
                  {
                    value: 'dateAddedNewest',
                    label: t('playlistView.sort.dateAddedNewest'),
                  },
                  {
                    value: 'dateAddedOldest',
                    label: t('playlistView.sort.dateAddedOldest'),
                  },
                  {
                    value: 'mostPopular',
                    label: t('playlistView.sort.mostPopular'),
                  },
                  {
                    value: 'publishedNewest',
                    label: t('playlistView.sort.publishedNewest'),
                  },
                  {
                    value: 'publishedOldest',
                    label: t('playlistView.sort.publishedOldest'),
                  },
                ]}
                onChange={setSortOrder}
                ariaLabel={t('playlistView.sortAriaLabel')}
                className={styles.sortButton}
              />
            </div>
            {(playlist.videoCount ?? 0) === 0 ? (
              <EmptyState
                title={t('playlistView.emptyPlaylist')}
                description={t('playlistView.emptyPlaylistDescription')}
              />
            ) : (
              slug && (
                <PlaylistVideoList
                  slug={slug}
                  sortOrder={sortOrder}
                  displayName={displayName}
                  videoCount={playlist.videoCount ?? 0}
                  queueBuiltRef={queueBuiltRef}
                  onSortChange={setSortOrder}
                />
              )
            )}
          </div>
        </div>
      )}
    </PageContainer>
  )
}
