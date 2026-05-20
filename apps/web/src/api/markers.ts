import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { QUERY_STALE_TIMES } from '@/lib/query-cache'
import type {
  CreateMarkerDto,
  Marker,
  MarkerListResponse,
} from '@shared/schemas/marker.schema'

export function useMarkersWithVideos() {
  const query = useInfiniteQuery({
    queryKey: queryKeys.markers.paginated(),
    queryFn: ({ pageParam }) =>
      api.get<MarkerListResponse>(`/markers?page=${pageParam}&limit=30`),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined,
    staleTime: QUERY_STALE_TIMES.markers,
  })

  return {
    ...query,
    data: query.data?.pages.flatMap((page) => page.markers) ?? [],
  }
}

export function useMarkers(videoId: number | null) {
  return useQuery({
    queryKey: queryKeys.markers.list(videoId!),
    queryFn: () => api.get<Marker[]>(`/videos/${videoId}/markers`),
    staleTime: QUERY_STALE_TIMES.markers,
    enabled: videoId !== null,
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
