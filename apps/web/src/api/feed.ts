import { useQuery } from '@tanstack/react-query'
import type { VideoListQuery, VideoListResponse } from '@shared/schemas/video.schema'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/queryKeys'

function buildSearchParams(params: VideoListQuery): string {
  const entries = Object.entries(params).filter(([_, v]) => v !== undefined)
  return new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString()
}

export function useFeedVideos(params: VideoListQuery) {
  return useQuery({
    queryKey: queryKeys.videos.list(params),
    queryFn: () => api.get<VideoListResponse>(`/videos?${buildSearchParams(params)}`),
  })
}
