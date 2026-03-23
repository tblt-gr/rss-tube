import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  CreatePlaylistDto,
  Playlist,
  UpdatePlaylistDto,
} from '@shared/schemas/playlist.schema'
import type { Video } from '@shared/schemas/video.schema'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/queryKeys'

export function usePlaylists() {
  return useQuery({
    queryKey: queryKeys.playlists.list(),
    queryFn: () => api.get<Playlist[]>('/playlists'),
  })
}

export function usePlaylist(id: number) {
  return useQuery({
    queryKey: queryKeys.playlists.detail(id),
    queryFn: () => api.get<Playlist>(`/playlists/${id}`),
  })
}

export function usePlaylistItems(id: number) {
  return useQuery({
    queryKey: queryKeys.playlists.items(id),
    queryFn: () => api.get<Video[]>(`/playlists/${id}/items`),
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
