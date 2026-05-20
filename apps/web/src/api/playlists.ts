import { useCallback } from 'react'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  CreatePlaylistDto,
  MoveVideoInPlaylistDto,
  Playlist,
  PlaylistDetailQuery,
  PlaylistDetailResponse,
  PlaylistListResponse,
  PlaylistVideoIdsResponse,
  PlaylistVideoResponse,
  PlaylistWithVideos,
  ReorderPlaylistDto,
  UpdatePlaylistDto,
} from '@shared/schemas/playlist.schema'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { QUERY_STALE_TIMES } from '@/lib/query-cache'

function reorderPlaylistItems(
  playlist: PlaylistWithVideos,
  videoIds: ReorderPlaylistDto['videoIds'],
): PlaylistWithVideos {
  const displayedVideoIds = [...videoIds].reverse()
  const positionByVideoId = new Map(
    displayedVideoIds.map((videoId, index) => [videoId, displayedVideoIds.length - index - 1]),
  )
  const nextVideos = [...playlist.videos].sort((a, b) => {
    const aPosition = positionByVideoId.get(a.videoId)
    const bPosition = positionByVideoId.get(b.videoId)

    if (aPosition == null && bPosition == null) return 0
    if (aPosition == null) return 1
    if (bPosition == null) return -1
    return bPosition - aPosition
  })

  return {
    ...playlist,
    videos: nextVideos.map((item) => ({
      ...item,
      position: positionByVideoId.get(item.videoId) ?? item.position,
    })),
  }
}

export function playlistDetailQueryOptions(slug: string, params?: PlaylistDetailQuery) {
  return {
    queryKey: queryKeys.playlists.detail(slug, params),
    queryFn: () =>
      api.get<PlaylistWithVideos>(`/playlists/${slug}${buildPlaylistSearchParams(params)}`),
    staleTime: QUERY_STALE_TIMES.stableResource,
  }
}

function invalidatePlaylistList(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: queryKeys.playlists.list() })
  return queryClient.invalidateQueries({ queryKey: queryKeys.playlists.paginated() })
}

function invalidatePlaylistDetails(
  queryClient: ReturnType<typeof useQueryClient>,
  playlistSlug: string,
) {
  return queryClient.invalidateQueries({ queryKey: queryKeys.playlists.detailPrefix(playlistSlug) })
}

function invalidatePlaylistMembership(
  queryClient: ReturnType<typeof useQueryClient>,
  videoId: number,
) {
  return queryClient.invalidateQueries({ queryKey: queryKeys.playlists.containingVideo(videoId) })
}

function invalidateAllPlaylistMemberships(queryClient: ReturnType<typeof useQueryClient>) {
  return queryClient.invalidateQueries({ queryKey: queryKeys.playlists.containingVideoAll() })
}

export function usePlaylists() {
  return useQuery({
    queryKey: queryKeys.playlists.list(),
    queryFn: () => api.get<Playlist[]>('/playlists'),
    staleTime: QUERY_STALE_TIMES.stableResource,
  })
}

type PlaylistPaginatedParams = {
  limit?: number
  q?: string
  sort?: 'default' | 'az' | 'recentlyAdded'
  systemTypes?: Array<'WATCH_LATER' | 'LIKES'>
}

function buildListSearchParams(params: PlaylistPaginatedParams & { page: number }) {
  const entries = Object.entries(params).filter(
    ([_, value]) =>
      value !== undefined &&
      value !== '' &&
      value !== 'default' &&
      (!Array.isArray(value) || value.length > 0),
  )
  return new URLSearchParams(
    entries.map(([key, value]) => [key, Array.isArray(value) ? value.join(',') : String(value)]),
  ).toString()
}

export function usePlaylistsPaginated(params: PlaylistPaginatedParams = {}) {
  const limit = params.limit ?? 30
  const query = useInfiniteQuery({
    queryKey: queryKeys.playlists.paginated(params),
    queryFn: ({ pageParam }) =>
      api.get<PlaylistListResponse>(
        `/playlists?${buildListSearchParams({ page: pageParam, limit, ...params })}`,
      ),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined,
    staleTime: QUERY_STALE_TIMES.stableResource,
  })

  return {
    ...query,
    playlists: query.data?.pages.flatMap((page) => page.playlists) ?? [],
  }
}

function buildPlaylistSearchParams(params?: PlaylistDetailQuery): string {
  if (!params) return ''
  const entries = Object.entries(params).filter(([_, v]) => v !== undefined)
  const query = new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString()
  return query ? `?${query}` : ''
}

type InfinitePlaylistParams = {
  sort?: PlaylistDetailQuery['sort']
  q?: string
  limit?: number
}

function buildInfinitePlaylistParams(params: InfinitePlaylistParams & { page: number }): string {
  const entries = Object.entries(params).filter(([_, v]) => v !== undefined && v !== '')
  return new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString()
}

export function useInfinitePlaylist(slug: string | null, params: InfinitePlaylistParams) {
  const limit = params.limit ?? 30
  const query = useInfiniteQuery({
    queryKey: queryKeys.playlists.infinite(slug!, params),
    queryFn: ({ pageParam }) =>
      api.get<PlaylistDetailResponse>(
        `/playlists/${slug}?${buildInfinitePlaylistParams({ ...params, page: pageParam, limit })}`,
      ),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined,
    staleTime: QUERY_STALE_TIMES.stableResource,
    enabled: slug !== null,
  })

  const firstPage = query.data?.pages[0]
  return {
    ...query,
    videos: query.data?.pages.flatMap((page) => page.videos) ?? [],
    playlist: firstPage
      ? {
          slug: firstPage.slug,
          name: firstPage.name,
          type: firstPage.type,
          thumbnailUrl: firstPage.thumbnailUrl,
          videoCount: firstPage.videoCount,
        }
      : undefined,
  }
}

export function usePlaylistVideoIds(slug: string | null) {
  return useQuery({
    queryKey: queryKeys.playlists.videoIds(slug!),
    queryFn: () => api.get<PlaylistVideoIdsResponse>(`/playlists/${slug}/video-ids`),
    enabled: false,
    staleTime: 0,
  })
}

export function usePlaylist(slug: string | null, params?: PlaylistDetailQuery) {
  return useQuery({
    ...playlistDetailQueryOptions(slug!, params),
    enabled: slug !== null,
  })
}

export function usePrefetchPlaylist() {
  const queryClient = useQueryClient()
  return useCallback(
    (slug: string) => queryClient.prefetchQuery(playlistDetailQueryOptions(slug)),
    [queryClient],
  )
}

export function useCreatePlaylist() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (dto: CreatePlaylistDto) => api.post<Playlist>('/playlists', dto),
    onSuccess: () => {
      invalidatePlaylistList(queryClient)
    },
  })
}

export function useUpdatePlaylist() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ slug, ...dto }: UpdatePlaylistDto & { slug: string }) =>
      api.patch<Playlist>(`/playlists/${slug}`, dto),
    onSuccess: (playlist, { slug: oldSlug }) => {
      invalidatePlaylistList(queryClient)
      queryClient.removeQueries({ queryKey: queryKeys.playlists.detailPrefix(oldSlug) })
      invalidatePlaylistDetails(queryClient, playlist.slug)
      invalidateAllPlaylistMemberships(queryClient)
    },
  })
}

export function useDeletePlaylist() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (slug: string) => api.delete<void>(`/playlists/${slug}`),
    onSuccess: (_data, slug) => {
      invalidatePlaylistList(queryClient)
      queryClient.removeQueries({ queryKey: queryKeys.playlists.detailPrefix(slug) })
      invalidateAllPlaylistMemberships(queryClient)
    },
  })
}

export function useAddVideoToPlaylist() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ playlistSlug, videoId }: { playlistSlug: string; videoId: number }) =>
      api.post<PlaylistVideoResponse>(`/playlists/${playlistSlug}/videos`, { videoId }),
    onSuccess: (_data, { playlistSlug, videoId }) => {
      invalidatePlaylistList(queryClient)
      invalidatePlaylistDetails(queryClient, playlistSlug)
      invalidatePlaylistMembership(queryClient, videoId)
    },
  })
}

export function useRemoveVideoFromPlaylist() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ playlistSlug, videoId }: { playlistSlug: string; videoId: number }) =>
      api.delete<void>(`/playlists/${playlistSlug}/videos/${videoId}`),
    onMutate: async ({ playlistSlug, videoId }) => {
      const queryKey = queryKeys.playlists.detail(playlistSlug)
      await queryClient.cancelQueries({ queryKey })
      const previous = queryClient.getQueryData<PlaylistWithVideos>(queryKey)
      queryClient.setQueryData<PlaylistWithVideos>(queryKey, (old) => {
        if (!old) return old
        const videos = old.videos.filter((item) => item.videoId !== videoId)
        return { ...old, videos, videoCount: videos.length }
      })
      return { previous, queryKey }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(context.queryKey, context.previous)
      }
    },
    onSuccess: (_data, { playlistSlug, videoId }) => {
      invalidatePlaylistList(queryClient)
      invalidatePlaylistDetails(queryClient, playlistSlug)
      invalidatePlaylistMembership(queryClient, videoId)
    },
  })
}

export function usePlaylistsContainingVideo(videoId: number) {
  return useQuery({
    queryKey: queryKeys.playlists.containingVideo(videoId),
    queryFn: () => api.get<string[]>(`/playlists/containing-video/${videoId}`),
    staleTime: QUERY_STALE_TIMES.stableResource,
    enabled: videoId > 0,
  })
}

export function useAddExternalVideoToPlaylist() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ playlistSlug, youtubeUrl }: { playlistSlug: string; youtubeUrl: string }) =>
      api.post<PlaylistVideoResponse>(`/playlists/${playlistSlug}/videos/external`, { youtubeUrl }),
    onSuccess: (response, { playlistSlug }) => {
      invalidatePlaylistList(queryClient)
      invalidatePlaylistDetails(queryClient, playlistSlug)
      invalidatePlaylistMembership(queryClient, response.video.id)
    },
  })
}

export function useMoveVideoInPlaylist() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      playlistSlug,
      videoId,
      direction,
    }: {
      playlistSlug: string
      videoId: number
      direction: MoveVideoInPlaylistDto['direction']
    }) => api.patch(`/playlists/${playlistSlug}/videos/${videoId}/position`, { direction }),
    onSuccess: (_data, { playlistSlug }) => {
      invalidatePlaylistDetails(queryClient, playlistSlug)
    },
  })
}

export function useSetPlaylistThumbnail() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ playlistSlug, videoId }: { playlistSlug: string; videoId: number }) =>
      api.patch(`/playlists/${playlistSlug}/thumbnail`, { videoId }),
    onSuccess: (_data, { playlistSlug }) => {
      invalidatePlaylistList(queryClient)
      invalidatePlaylistDetails(queryClient, playlistSlug)
    },
  })
}

export function useReorderPlaylistVideos() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      playlistSlug,
      videoIds,
    }: {
      playlistSlug: string
      videoIds: ReorderPlaylistDto['videoIds']
    }) => api.patch(`/playlists/${playlistSlug}/videos/reorder`, { videoIds }),
    onMutate: async ({ playlistSlug, videoIds }) => {
      const queryKey = queryKeys.playlists.detail(playlistSlug)
      await queryClient.cancelQueries({ queryKey })
      const previous = queryClient.getQueryData<PlaylistWithVideos>(queryKey)
      queryClient.setQueryData<PlaylistWithVideos>(queryKey, (old) => {
        if (!old) return old
        return reorderPlaylistItems(old, videoIds)
      })
      return { previous, queryKey }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(context.queryKey, context.previous)
      }
    },
    onSuccess: (_data, { playlistSlug }) => {
      invalidatePlaylistDetails(queryClient, playlistSlug)
    },
  })
}

export function useResetPlaylistThumbnail() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ playlistSlug }: { playlistSlug: string }) =>
      api.delete(`/playlists/${playlistSlug}/thumbnail`),
    onSuccess: (_data, { playlistSlug }) => {
      invalidatePlaylistList(queryClient)
      invalidatePlaylistDetails(queryClient, playlistSlug)
    },
  })
}
