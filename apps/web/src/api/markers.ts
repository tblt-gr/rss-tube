import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { QUERY_STALE_TIMES } from '@/lib/query-cache'
import type {
  CreateMarkerDto,
  Marker,
  MarkerListResponse,
  UpdateMarkerDto,
} from '@shared/schemas/marker.schema'
import { DEFAULT_PAGE_LIMIT } from '@shared/constants'

type MarkerPaginatedParams = {
  q?: string
  sortBy?: 'recent' | 'video-az' | 'marker-az'
}

function buildMarkerSearchParams(params: MarkerPaginatedParams & { page: number; limit: number }) {
  const entries = Object.entries(params).filter(([_, value]) => value !== undefined && value !== '')
  return new URLSearchParams(entries.map(([key, value]) => [key, String(value)])).toString()
}

export function useMarkersWithVideos(params: MarkerPaginatedParams = {}) {
  const query = useInfiniteQuery({
    queryKey: queryKeys.markers.paginated(params),
    queryFn: ({ pageParam }) =>
      api.get<MarkerListResponse>(
        `/markers?${buildMarkerSearchParams({ page: pageParam, limit: DEFAULT_PAGE_LIMIT, ...params })}`,
      ),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined,
    staleTime: QUERY_STALE_TIMES.markers,
  })

  return {
    ...query,
    markers: query.data?.pages.flatMap((page) => page.markers) ?? [],
    total: query.data?.pages[0]?.total,
  }
}

export function useMarkers(videoId: number | null) {
  return useQuery({
    queryKey: queryKeys.markers.list(videoId!),
    queryFn: () => api.get<Marker[]>(`/videos/${videoId}/markers`),
    staleTime: QUERY_STALE_TIMES.markers,
    enabled: videoId !== null && videoId > 0,
  })
}

export function useCreateMarker() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ videoId, dto }: { videoId: number; dto: CreateMarkerDto }) =>
      api.post<Marker>(`/videos/${videoId}/markers`, dto),
    onSuccess: (_, { videoId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.markers.list(videoId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.markers.paginated() })
    },
  })
}

export function useDeleteMarker() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ videoId, markerId }: { videoId: number; markerId: number }) =>
      api.delete<void>(`/videos/${videoId}/markers/${markerId}`),
    onSuccess: (_, { videoId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.markers.list(videoId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.markers.paginated() })
    },
  })
}

export function useUpdateMarker() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      videoId,
      markerId,
      dto,
    }: {
      videoId: number
      markerId: number
      dto: UpdateMarkerDto
    }) => api.patch<Marker>(`/videos/${videoId}/markers/${markerId}`, dto),
    onSuccess: (_, { videoId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.markers.list(videoId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.markers.paginated() })
    },
  })
}
