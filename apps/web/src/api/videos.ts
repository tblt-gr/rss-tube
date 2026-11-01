import {
  type InfiniteData,
  type QueryKey,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import type {
  Video,
  VideoListResponse,
  VideoSuggestionsQuery,
  VideoSuggestionsResponse,
} from '@shared/schemas/video.schema'
import type { PlaylistWithVideos } from '@shared/schemas/playlist.schema'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { QUERY_STALE_TIMES } from '@/lib/query-cache'
import { LIKES_SLUG } from '@/lib/constants'

interface UpdateVideoPositionVariables {
  videoId: number
  position: number
  duration?: number
  hideFromFeedOnWatched?: boolean
}

type VideoListCache = VideoListResponse | InfiniteData<VideoListResponse>

function isInfiniteVideoList(data: VideoListCache): data is InfiniteData<VideoListResponse> {
  return 'pages' in data && Array.isArray(data.pages)
}

function patchVideoListResponse(
  data: VideoListResponse,
  videoId: number,
  patch: { savedPosition: number; duration?: number },
  removeVideo: boolean,
): VideoListResponse {
  const videos = removeVideo
    ? data.videos.filter((video) => video.id !== videoId)
    : data.videos.map((video) => (video.id === videoId ? { ...video, ...patch } : video))
  const removedCount = data.videos.length - videos.length

  return {
    ...data,
    videos,
    total: removedCount > 0 ? Math.max(0, data.total - removedCount) : data.total,
  }
}

function patchVideoListCache(
  data: VideoListCache | undefined,
  videoId: number,
  patch: { savedPosition: number; duration?: number },
  removeVideo: boolean,
): VideoListCache | undefined {
  if (!data) return data
  if (!isInfiniteVideoList(data)) return patchVideoListResponse(data, videoId, patch, removeVideo)

  return {
    ...data,
    pages: data.pages.map((page) => patchVideoListResponse(page, videoId, patch, removeVideo)),
  }
}

function isHideWatchedVideoListQuery(queryKey: QueryKey): boolean {
  if (queryKey[0] !== 'videos') return false
  if (queryKey[1] !== 'list' && queryKey[1] !== 'infinite-list') return false

  const params = queryKey[2]
  return typeof params === 'object' && params !== null && 'hideWatched' in params
    ? params.hideWatched === true
    : false
}

export function useVideoSuggestions(videoId: number, params?: VideoSuggestionsQuery) {
  const source: VideoSuggestionsQuery | undefined = !params?.source
    ? undefined
    : params.source === 'category'
      ? { source: 'category', categoryId: params.categoryId }
      : { source: params.source }

  const excludeIds = params?.excludeIds?.length
    ? [...params.excludeIds].sort((a, b) => a - b)
    : undefined

  const normalized: VideoSuggestionsQuery | undefined =
    source || excludeIds ? { ...source, ...(excludeIds ? { excludeIds } : {}) } : undefined

  const search = new URLSearchParams()
  if (normalized?.source) search.set('source', normalized.source)
  if (normalized?.categoryId !== undefined) search.set('categoryId', String(normalized.categoryId))
  if (excludeIds) search.set('excludeIds', excludeIds.join(','))
  const queryString = search.toString()

  return useQuery({
    queryKey: queryKeys.videos.suggestions(videoId, normalized),
    queryFn: () =>
      api.get<VideoSuggestionsResponse>(
        `/videos/${videoId}/suggestions${queryString ? `?${queryString}` : ''}`,
      ),
    staleTime: QUERY_STALE_TIMES.videoMetadata,
    enabled: videoId > 0,
    placeholderData: (previousData) => previousData,
  })
}

export function useExternalVideo(youtubeId: string | null) {
  return useQuery({
    queryKey: queryKeys.videos.external(youtubeId ?? ''),
    queryFn: () => api.get<Video>(`/videos/external/${youtubeId}`),
    staleTime: QUERY_STALE_TIMES.videoMetadata,
    enabled: !!youtubeId,
  })
}

export function useMaterializeExternalVideo() {
  return useMutation({
    mutationFn: (youtubeId: string) => api.post<Video>('/videos/external', { youtubeId }),
  })
}

export function backfillVideosMetadata() {
  return api.post<void>('/videos/backfill-metadata', {})
}

export function cancelBackfillVideosMetadata() {
  return api.post<void>('/videos/backfill-metadata/cancel', {})
}

export function useUpdateVideoPosition() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ videoId, position, duration }: UpdateVideoPositionVariables) =>
      api.patch<void>(`/videos/${videoId}/position`, {
        position,
        ...(duration !== undefined ? { duration } : {}),
      }),
    onSuccess: (_data, { videoId, position, duration, hideFromFeedOnWatched }) => {
      const isWatched = duration != null && position >= duration - 10
      const patch = { savedPosition: position, ...(duration != null ? { duration } : {}) }
      const removeWatchedVideo = hideFromFeedOnWatched === true && isWatched
      queryClient
        .getQueriesData<VideoListCache>({ queryKey: queryKeys.videos.all })
        .forEach(([queryKey, old]) => {
          queryClient.setQueryData(
            queryKey,
            patchVideoListCache(
              old,
              videoId,
              patch,
              removeWatchedVideo && isHideWatchedVideoListQuery(queryKey),
            ),
          )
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
      if (isWatched) {
        queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
        queryClient.invalidateQueries({ queryKey: queryKeys.categories.all })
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
  queryClient.setQueriesData<VideoListCache>({ queryKey: queryKeys.videos.all }, (old) => {
    if (!old) return old
    if (isInfiniteVideoList(old)) {
      return {
        ...old,
        pages: old.pages.map((page) => ({
          ...page,
          videos: page.videos.map((v) => (v.id === videoId ? { ...v, isLiked } : v)),
        })),
      }
    }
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

export function useDeleteVideo() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (videoId: number) => api.delete<void>(`/videos/${videoId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.history.all })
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
    onSuccess: (_data, videoId) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.list() })
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.detailPrefix(LIKES_SLUG) })
      queryClient.invalidateQueries({ queryKey: queryKeys.playlists.containingVideo(videoId) })
    },
  })
}
