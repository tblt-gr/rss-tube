import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Video, VideoListQuery, VideoListResponse } from '@shared/schemas/video.schema'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { QUERY_STALE_TIMES } from '@/lib/query-cache'

function buildSearchParams(params: VideoListQuery): string {
  const entries = Object.entries(params).filter(([_, v]) => v !== undefined)
  return new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString()
}

export function useFeedVideos(params: VideoListQuery, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.videos.list(params),
    queryFn: () => api.get<VideoListResponse>(`/videos?${buildSearchParams(params)}`),
    staleTime: QUERY_STALE_TIMES.feed,
    enabled: options?.enabled,
  })
}

export function useHideVideo() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, isHidden }: { id: number; isHidden: boolean }) =>
      api.patch<Video>(`/videos/${id}/hide`, { isHidden }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
    },
  })
}
