import { useCallback, useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useShallow } from 'zustand/react/shallow'
import type { PlaylistDetailQuery } from '@shared/schemas/playlist.schema'
import { playlistPageQueryOptions } from '@/api/playlists'
import { usePlayerStore } from '@/stores/player-store'

const PREFETCH_THRESHOLD = 3

export function useQueuePagination() {
  const queryClient = useQueryClient()
  const fetchingRef = useRef(false)

  const { slug, sort, hasMore, shuffleEnabled, currentPosition, queueLength } = usePlayerStore(
    useShallow((s) => ({
      slug: s.queueSourceSlug,
      sort: s.queueSourceSort,
      hasMore: s.queueHasMore,
      shuffleEnabled: s.shuffleEnabled,
      currentPosition: s.currentPosition,
      queueLength: s.queue.length,
    })),
  )
  const appendToQueue = usePlayerStore((s) => s.appendToQueue)
  const setLoadMoreQueue = usePlayerStore((s) => s.setLoadMoreQueue)

  const loadMore = useCallback(async () => {
    const state = usePlayerStore.getState()
    if (!state.queueSourceSlug || !state.queueHasMore || fetchingRef.current) return
    fetchingRef.current = true
    try {
      const nextPage = state.queuePage + 1
      const res = await queryClient.fetchQuery(
        playlistPageQueryOptions(state.queueSourceSlug, {
          sort: (state.queueSourceSort ?? undefined) as PlaylistDetailQuery['sort'],
          page: nextPage,
        }),
      )
      appendToQueue(
        res.videos.map((item) => item.video),
        res.page,
        res.page < res.totalPages,
      )
    } catch {
      // Silent — playback continues with the already loaded queue
    } finally {
      fetchingRef.current = false
    }
  }, [queryClient, appendToQueue])

  useEffect(() => {
    setLoadMoreQueue(loadMore)
    return () => setLoadMoreQueue(null)
  }, [loadMore, setLoadMoreQueue])

  useEffect(() => {
    if (!slug || !hasMore) return
    // Shuffle needs the full set, so drain every page; otherwise prefetch near the end
    if (shuffleEnabled || currentPosition >= queueLength - PREFETCH_THRESHOLD) {
      void loadMore()
    }
  }, [slug, sort, hasMore, shuffleEnabled, currentPosition, queueLength, loadMore])
}
