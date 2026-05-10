import { useCallback } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  Playlist,
  PlaylistWithVideos,
  PlaylistDetailQuery,
  CreatePlaylistDto,
  UpdatePlaylistDto,
  PlaylistVideoResponse,
  MoveVideoInPlaylistDto,
  ReorderPlaylistDto,
} from '@shared/schemas/playlist.schema'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { QUERY_STALE_TIMES } from '@/lib/query-cache'

function playlistDetailQueryOptions(slug: string, params?: PlaylistDetailQuery) {
  return {
    queryKey: queryKeys.playlists.detail(slug, params),
    queryFn: () =>
      api.get<PlaylistWithVideos>(`/playlists/${slug}${buildPlaylistSearchParams(params)}`),
    staleTime: QUERY_STALE_TIMES.stableResource,
  }
}

function invalidatePlaylistList(queryClient: ReturnType<typeof useQueryClient>) {
  return queryClient.invalidateQueries({ queryKey: queryKeys.playlists.list() })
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

function buildPlaylistSearchParams(params?: PlaylistDetailQuery): string {
  if (!params) return ''
  const entries = Object.entries(params).filter(([_, v]) => v !== undefined)
  const query = new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString()
  return query ? `?${query}` : ''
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
