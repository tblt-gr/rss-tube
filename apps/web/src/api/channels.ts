import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Channel, CreateChannelDto, UpdateChannelDto } from '@shared/schemas/channel.schema'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'

export function useChannels() {
  return useQuery({
    queryKey: queryKeys.channels.list(),
    queryFn: () => api.get<Channel[]>('/channels'),
  })
}

export function useChannel(id: number | null) {
  return useQuery({
    queryKey: id !== null ? queryKeys.channels.detail(id) : ['channels', null],
    queryFn: () => api.get<Channel>(`/channels/${id}`),
    enabled: id !== null && !isNaN(id),
  })
}

export function useChannelByYoutubeId(youtubeId: string | null) {
  return useQuery({
    queryKey: youtubeId !== null ? queryKeys.channels.byYoutubeId(youtubeId) : ['channels', 'by-youtube-id', null],
    queryFn: () => api.get<Channel>(`/channels/by-youtube-id/${youtubeId}`),
    enabled: youtubeId !== null,
  })
}

export function useCreateChannel() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (dto: CreateChannelDto) => api.post<Channel>('/channels', dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
    },
  })
}

export function useUpdateChannel() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...dto }: UpdateChannelDto & { id: number }) =>
      api.patch<Channel>(`/channels/${id}`, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
    },
  })
}

export function useDeleteChannel() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/channels/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
    },
  })
}
