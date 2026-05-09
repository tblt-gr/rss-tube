import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { VideoListResponse, VideoSuggestionsResponse } from '@shared/schemas/video.schema'
import type { PlaylistWithVideos } from '@shared/schemas/playlist.schema'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { QUERY_STALE_TIMES } from '@/lib/query-cache'
import { LIKES_SLUG } from '@/lib/constants'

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
      queryClient.setQueriesData<PlaylistWithVideos>(
        { predicate: ({ queryKey }) => isPlaylistDetailQueryKey(queryKey) },
        (old) => {
          if (!old?.videos) return old
          return {
            ...old,
            videos: old.videos.map((item) =>
              item.video.id === videoId
                ? {
                    ...item,
                    video: {
                      ...item.video,
                      savedPosition: position,
                      ...(duration != null ? { duration } : {}),
                    },
                  }
                : item,
            ),
          }
        },
      )
      if (duration != null && position >= duration - 10) {
        queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
      }
    },
    onError: (err) => {
      if (import.meta.env.DEV) console.warn('[useUpdateVideoPosition] failed:', err)
    },
  })
}

function isPlaylistDetailQueryKey(queryKey: readonly unknown[]) {
  return (
    queryKey[0] === 'playlists' &&
    typeof queryKey[1] === 'string' &&
    queryKey[1] !== 'list' &&
    queryKey[1] !== 'containing-video'
  )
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
    onSuccess: (_data, videoId) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.list() })
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.detailPrefix(LIKES_SLUG) })
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.containingVideo(videoId) })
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
    onSuccess: (_data, videoId) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.list() })
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.detailPrefix(LIKES_SLUG) })
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.containingVideo(videoId) })
    },
  })
}
