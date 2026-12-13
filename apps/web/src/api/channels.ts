import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import type {
  Channel,
  ChannelListResponse,
  CreateChannelDto,
  DeleteChannelDto,
  ResolveChannelResponse,
  UpdateChannelDto,
} from '@shared/schemas/channel.schema'
import { DEFAULT_PAGE_LIMIT } from '@shared/constants'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { QUERY_STALE_TIMES } from '@/lib/query-cache'

function invalidateChannelQueries(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: queryKeys.channels.all })
  queryClient.invalidateQueries({ queryKey: queryKeys.categories.list() })
}

export function useChannels() {
  return useQuery({
    queryKey: queryKeys.channels.list(),
    queryFn: () => api.get<Channel[]>('/channels'),
    staleTime: QUERY_STALE_TIMES.stableResource,
  })
}

export function useChannelsPaginated(limit = DEFAULT_PAGE_LIMIT, search?: string) {
  const trimmedSearch = search?.trim() || undefined
  const query = useInfiniteQuery({
    queryKey: queryKeys.channels.paginated(trimmedSearch),
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ page: String(pageParam), limit: String(limit) })
      if (trimmedSearch) params.set('search', trimmedSearch)
      return api.get<ChannelListResponse>(`/channels?${params.toString()}`)
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined,
    staleTime: QUERY_STALE_TIMES.stableResource,
    placeholderData: keepPreviousData,
  })

  return {
    ...query,
    channels: query.data?.pages.flatMap((page) => page.channels) ?? [],
    total: query.data?.pages[0]?.total,
  }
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

export function useResolveChannel() {
  return useMutation({
    mutationFn: (input: string) =>
      api.get<ResolveChannelResponse>(`/channels/resolve?${new URLSearchParams({ input })}`),
  })
}

export function useCreateChannel() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (dto: CreateChannelDto) => api.post<Channel>('/channels', dto),
    onSuccess: () => {
      invalidateChannelQueries(queryClient)
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
    },
  })
}

export function useUpdateChannel() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...dto }: UpdateChannelDto & { id: number }) =>
      api.patch<Channel>(`/channels/${id}`, dto),
    onSuccess: (_channel, { id }) => {
      invalidateChannelQueries(queryClient)
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.detail(id) })
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
    },
  })
}

export function useRefreshChannelMetadata() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.post<Channel>(`/channels/${id}/refresh-metadata`, {}),
    onSuccess: (_channel, id) => {
      invalidateChannelQueries(queryClient)
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.detail(id) })
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
    },
  })
}

export function refreshAllChannelsMetadata() {
  return api.post<void>('/channels/refresh-all-metadata', {})
}

export function cancelRefreshAllChannelsMetadata() {
  return api.post<void>('/channels/refresh-all-metadata/cancel', {})
}

export function useDeleteChannel() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...dto }: DeleteChannelDto & { id: number }) =>
      api.delete<void>(`/channels/${id}`, dto),
    onSuccess: (_data, { id }) => {
      invalidateChannelQueries(queryClient)
      queryClient.removeQueries({ queryKey: queryKeys.channels.detail(id) })
      queryClient.removeQueries({ queryKey: queryKeys.channels.byYoutubeIdAll() })
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
    },
  })
}
