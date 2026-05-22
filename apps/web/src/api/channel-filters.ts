import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { QUERY_STALE_TIMES } from '@/lib/query-cache'
import type {
  ChannelFilter,
  CreateChannelFilterDto,
  UpdateChannelFilterDto,
} from '@shared/schemas/channel-filter.schema'

export function useChannelFilters(channelId: number) {
  return useQuery({
    queryKey: queryKeys.channels.filters(channelId),
    queryFn: () => api.get<ChannelFilter[]>(`/channels/${channelId}/filters`),
    staleTime: QUERY_STALE_TIMES.filters,
  })
}

export function useCreateChannelFilter(channelId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (dto: CreateChannelFilterDto) =>
      api.post<ChannelFilter>(`/channels/${channelId}/filters`, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.filters(channelId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.list() })
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.paginated() })
    },
  })
}

export function useUpdateChannelFilter(channelId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ filterId, dto }: { filterId: number; dto: UpdateChannelFilterDto }) =>
      api.patch<ChannelFilter>(`/channels/${channelId}/filters/${filterId}`, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.filters(channelId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.list() })
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.paginated() })
    },
  })
}

export function useDeleteChannelFilter(channelId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (filterId: number) =>
      api.delete<void>(`/channels/${channelId}/filters/${filterId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.filters(channelId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.list() })
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.paginated() })
    },
  })
}
