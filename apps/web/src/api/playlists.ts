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

export function usePlaylists() {
  return useQuery({
    queryKey: queryKeys.playlists.list(),
    queryFn: () => api.get<Playlist[]>('/playlists'),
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
    queryKey: queryKeys.playlists.detail(slug!, params),
    queryFn: () =>
      api.get<PlaylistWithVideos>(`/playlists/${slug}${buildPlaylistSearchParams(params)}`),
    enabled: slug !== null,
  })
}

export function useCreatePlaylist() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (dto: CreatePlaylistDto) => api.post<Playlist>('/playlists', dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.all })
    },
  })
}

export function useUpdatePlaylist() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ slug, ...dto }: UpdatePlaylistDto & { slug: string }) =>
      api.patch<Playlist>(`/playlists/${slug}`, dto),
    onSuccess: (_data, { slug: oldSlug }) => {
      queryClient.removeQueries({ queryKey: queryKeys.playlists.detail(oldSlug) })
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.all })
    },
  })
}

export function useDeletePlaylist() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (slug: string) => api.delete<void>(`/playlists/${slug}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.all })
    },
  })
}

export function useAddVideoToPlaylist() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ playlistSlug, videoId }: { playlistSlug: string; videoId: number }) =>
      api.post<PlaylistVideoResponse>(`/playlists/${playlistSlug}/videos`, { videoId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.all })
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.all })
    },
  })
}

export function usePlaylistsContainingVideo(videoId: number) {
  return useQuery({
    queryKey: queryKeys.playlists.containingVideo(videoId),
    queryFn: () => api.get<string[]>(`/playlists/containing-video/${videoId}`),
    enabled: videoId > 0,
  })
}

export function useAddExternalVideoToPlaylist() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ playlistSlug, youtubeUrl }: { playlistSlug: string; youtubeUrl: string }) =>
      api.post<PlaylistVideoResponse>(`/playlists/${playlistSlug}/videos/external`, { youtubeUrl }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.all })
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.all })
    },
  })
}

export function useSetPlaylistThumbnail() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ playlistSlug, videoId }: { playlistSlug: string; videoId: number }) =>
      api.patch(`/playlists/${playlistSlug}/thumbnail`, { videoId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.all })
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.all })
    },
  })
}

export function useResetPlaylistThumbnail() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ playlistSlug }: { playlistSlug: string }) =>
      api.delete(`/playlists/${playlistSlug}/thumbnail`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.playlists.all }),
  })
}
