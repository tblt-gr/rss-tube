import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  Channel,
  CreateChannelDto,
  DeleteChannelDto,
  UpdateChannelDto,
} from '@shared/schemas/channel.schema'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { QUERY_STALE_TIMES } from '@/lib/query-cache'

export function useChannels() {
  return useQuery({
    queryKey: queryKeys.channels.list(),
    queryFn: () => api.get<Channel[]>('/channels'),
    staleTime: QUERY_STALE_TIMES.stableResource,
  })
}

export function useChannel(id: number | null) {
  return useQuery({
    queryKey: id !== null ? queryKeys.channels.detail(id) : ['channels', null],
    queryFn: () => api.get<Channel>(`/channels/${id}`),
    staleTime: QUERY_STALE_TIMES.stableResource,
    enabled: id !== null && !isNaN(id),
  })
}

export function useChannelByYoutubeId(youtubeId: string | null) {
  return useQuery({
    queryKey: queryKeys.channels.byYoutubeId(youtubeId ?? ''),
    queryFn: () => api.get<Channel>(`/channels/by-youtube-id/${youtubeId}`),
    staleTime: QUERY_STALE_TIMES.stableResource,
    enabled: youtubeId !== null,
  })
}

export function useCreateChannel() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (dto: CreateChannelDto) => api.post<Channel>('/channels', dto),
    onSuccess: (channel) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.list() })
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.byYoutubeIdAll() })
      if (channel.youtubeChannelId !== null) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.channels.byYoutubeId(channel.youtubeChannelId),
        })
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
    },
  })
}

export function useUpdateChannel() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...dto }: UpdateChannelDto & { id: number }) =>
      api.patch<Channel>(`/channels/${id}`, dto),
    onSuccess: (channel, { id }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.list() })
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.detail(id) })
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.byYoutubeIdAll() })
      if (channel.youtubeChannelId !== null) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.channels.byYoutubeId(channel.youtubeChannelId),
        })
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
    },
  })
}

export function useRefreshChannelMetadata() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.post<Channel>(`/channels/${id}/refresh-metadata`, {}),
    onSuccess: (channel, id) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.list() })
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.detail(id) })
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.byYoutubeIdAll() })
      if (channel.youtubeChannelId !== null) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.channels.byYoutubeId(channel.youtubeChannelId),
        })
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
    },
  })
}

export function useDeleteChannel() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...dto }: DeleteChannelDto & { id: number }) =>
      api.delete<void>(`/channels/${id}`, dto),
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.list() })
      queryClient.removeQueries({ queryKey: queryKeys.channels.detail(id) })
      queryClient.removeQueries({ queryKey: queryKeys.channels.byYoutubeIdAll() })
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
    },
  })
}
