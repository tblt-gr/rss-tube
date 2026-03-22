import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Channel, CreateChannelDto } from '@shared/schemas/channel.schema'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/queryKeys'

export function useChannels() {
  return useQuery({
    queryKey: queryKeys.channels.list(),
    queryFn: () => api.get<Channel[]>('/channels'),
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
