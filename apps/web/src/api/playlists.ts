import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  Playlist,
  PlaylistWithVideos,
  CreatePlaylistDto,
  UpdatePlaylistDto,
  PlaylistVideoResponse,
  MoveVideoInPlaylistDto,
} from '@shared/schemas/playlist.schema'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'

export function usePlaylists() {
  return useQuery({
    queryKey: queryKeys.playlists.list(),
    queryFn: () => api.get<Playlist[]>('/playlists'),
  })
}

export function usePlaylist(id: number | null) {
  return useQuery({
    queryKey: queryKeys.playlists.detail(id!),
    queryFn: () => api.get<PlaylistWithVideos>(`/playlists/${id}`),
    enabled: id !== null,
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
    mutationFn: ({ id, ...dto }: UpdatePlaylistDto & { id: number }) =>
      api.patch<Playlist>(`/playlists/${id}`, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.all })
    },
  })
}

export function useDeletePlaylist() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/playlists/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.all })
    },
  })
}

export function useAddVideoToPlaylist() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ playlistId, videoId }: { playlistId: number; videoId: number }) =>
      api.post<PlaylistVideoResponse>(`/playlists/${playlistId}/videos`, { videoId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.all })
    },
  })
}

export function useRemoveVideoFromPlaylist() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ playlistId, videoId }: { playlistId: number; videoId: number }) =>
      api.delete<void>(`/playlists/${playlistId}/videos/${videoId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.all })
    },
  })
}

export function usePlaylistsContainingVideo(videoId: number) {
  return useQuery({
    queryKey: queryKeys.playlists.containingVideo(videoId),
    queryFn: () => api.get<number[]>(`/playlists/containing-video/${videoId}`),
    enabled: videoId > 0,
  })
}

export function useAddExternalVideoToPlaylist() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ playlistId, youtubeUrl }: { playlistId: number; youtubeUrl: string }) =>
      api.post<PlaylistVideoResponse>(`/playlists/${playlistId}/videos/external`, { youtubeUrl }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.all })
    },
  })
}

export function useMoveVideoInPlaylist() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      playlistId,
      videoId,
      direction,
    }: {
      playlistId: number
      videoId: number
      direction: MoveVideoInPlaylistDto['direction']
    }) => api.patch(`/playlists/${playlistId}/videos/${videoId}/position`, { direction }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.all })
    },
  })
}

export function useSetPlaylistThumbnail() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ playlistId, videoId }: { playlistId: number; videoId: number }) =>
      api.patch(`/playlists/${playlistId}/thumbnail`, { videoId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.all })
    },
  })
}

export function useResetPlaylistThumbnail() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ playlistId }: { playlistId: number }) =>
      api.delete(`/playlists/${playlistId}/thumbnail`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.playlists.all }),
  })
}
