import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { VideoListResponse, VideoSuggestionsResponse } from '@shared/schemas/video.schema'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { QUERY_STALE_TIMES } from '@/lib/query-cache'

export function useVideoSuggestions(videoId: number) {
  return useQuery({
    queryKey: queryKeys.videos.suggestions(videoId),
    queryFn: () => api.get<VideoSuggestionsResponse>(`/videos/${videoId}/suggestions`),
    staleTime: QUERY_STALE_TIMES.videoMetadata,
  })
}

export function useUpdateVideoPosition() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      videoId,
      position,
      duration,
    }: {
      videoId: number
      position: number
      duration?: number
    }) =>
      api.patch<void>(`/videos/${videoId}/position`, {
        position,
        ...(duration !== undefined ? { duration } : {}),
      }),
    onSuccess: (_data, { videoId, position, duration }) => {
      queryClient.setQueriesData<VideoListResponse>({ queryKey: queryKeys.videos.all }, (old) => {
        if (!old) return old
        return {
          ...old,
          videos: old.videos.map((v) =>
            v.id === videoId
              ? { ...v, savedPosition: position, ...(duration != null ? { duration } : {}) }
              : v,
          ),
        }
      })
      if (duration != null && position >= duration - 10) {
        queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
      }
    },
    onError: (err) => {
      if (import.meta.env.DEV) console.warn('[useUpdateVideoPosition] failed:', err)
    },
  })
}

function patchLikedInCache(
  queryClient: ReturnType<typeof useQueryClient>,
  videoId: number,
  isLiked: boolean,
) {
  queryClient.setQueriesData<VideoListResponse>({ queryKey: queryKeys.videos.all }, (old) => {
    if (!old) return old
    return { ...old, videos: old.videos.map((v) => (v.id === videoId ? { ...v, isLiked } : v)) }
  })
}

export function useLikeVideo() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (videoId: number) => api.post<void>(`/videos/${videoId}/like`, {}),
    onMutate: async (videoId) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.videos.all })
      const previous = queryClient.getQueriesData<VideoListResponse>({
        queryKey: queryKeys.videos.all,
      })
      patchLikedInCache(queryClient, videoId, true)
      return { previous }
    },
    onError: (_err, _id, context) => {
      context?.previous.forEach(([key, data]) => queryClient.setQueryData(key, data))
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.all })
    },
  })
}

export function useUnlikeVideo() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (videoId: number) => api.delete<void>(`/videos/${videoId}/like`),
    onMutate: async (videoId) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.videos.all })
      const previous = queryClient.getQueriesData<VideoListResponse>({
        queryKey: queryKeys.videos.all,
      })
      patchLikedInCache(queryClient, videoId, false)
      return { previous }
    },
    onError: (_err, _id, context) => {
      context?.previous.forEach(([key, data]) => queryClient.setQueryData(key, data))
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.all })
    },
  })
}
