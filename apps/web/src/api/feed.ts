import {
  type InfiniteData,
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import type {
  Video,
  VideoCountQuery,
  VideoCountResponse,
  VideoListQuery,
  VideoListResponse,
} from '@shared/schemas/video.schema'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { QUERY_STALE_TIMES } from '@/lib/query-cache'

type VideoListCache = VideoListResponse | InfiniteData<VideoListResponse>

function isInfiniteVideoList(data: VideoListCache): data is InfiniteData<VideoListResponse> {
  return 'pages' in data && Array.isArray(data.pages)
}

function removeVideoFromResponse(data: VideoListResponse, videoId: number): VideoListResponse {
  const videos = data.videos.filter((video) => video.id !== videoId)
  if (videos.length === data.videos.length) return data
  return { ...data, videos, total: Math.max(0, data.total - 1) }
}

function removeVideoFromCache(
  data: VideoListCache | undefined,
  videoId: number,
): VideoListCache | undefined {
  if (!data) return data
  if (!isInfiniteVideoList(data)) return removeVideoFromResponse(data, videoId)
  return { ...data, pages: data.pages.map((page) => removeVideoFromResponse(page, videoId)) }
}

function setHiddenInResponse(
  data: VideoListResponse,
  videoId: number,
  isHidden: boolean,
): VideoListResponse {
  const videos = data.videos.map((video) => (video.id === videoId ? { ...video, isHidden } : video))
  return { ...data, videos }
}

function setHiddenInCache(
  data: VideoListCache | undefined,
  videoId: number,
  isHidden: boolean,
): VideoListCache | undefined {
  if (!data) return data
  if (!isInfiniteVideoList(data)) return setHiddenInResponse(data, videoId, isHidden)
  return {
    ...data,
    pages: data.pages.map((page) => setHiddenInResponse(page, videoId, isHidden)),
  }
}

function includesHidden(queryKey: readonly unknown[]): boolean {
  const params = queryKey[2]
  return typeof params === 'object' && params !== null && 'includeHidden' in params
    ? Boolean((params as VideoListQuery).includeHidden)
    : false
}

function buildSearchParams(params: VideoListQuery | VideoCountQuery): string {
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

export function useInfiniteFeedVideos(params: VideoListQuery, options?: { enabled?: boolean }) {
  const { page: _page, ...keyParams } = params
  const query = useInfiniteQuery({
    queryKey: queryKeys.videos.infiniteList(keyParams),
    queryFn: ({ pageParam }) =>
      api.get<VideoListResponse>(`/videos?${buildSearchParams({ ...keyParams, page: pageParam })}`),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined,
    staleTime: QUERY_STALE_TIMES.feed,
    enabled: options?.enabled,
    placeholderData: (previousData, previousQuery) => {
      const prevParams = previousQuery?.queryKey[2] as Omit<VideoListQuery, 'page'> | undefined
      return prevParams?.categoryId === keyParams.categoryId ? previousData : undefined
    },
  })

  const lastPage = query.data?.pages[query.data.pages.length - 1]

  return {
    ...query,
    data: lastPage
      ? {
          ...lastPage,
          videos: query.data?.pages.flatMap((page) => page.videos) ?? [],
        }
      : undefined,
  }
}

export function useFeedVideoTotal(params: VideoCountQuery) {
  const queryString = buildSearchParams(params)

  return useQuery({
    queryKey: queryKeys.categories.videoTotal(params),
    queryFn: () =>
      api.get<VideoCountResponse>(`/videos/count${queryString ? `?${queryString}` : ''}`),
    staleTime: QUERY_STALE_TIMES.stableResource,
    placeholderData: keepPreviousData,
  })
}

export function useHideVideo() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, isHidden }: { id: number; isHidden: boolean }) =>
      api.patch<Video>(`/videos/${id}/hide`, { isHidden }),
    onMutate: async ({ id, isHidden }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.videos.all })
      const previous = queryClient.getQueriesData<VideoListCache>({
        queryKey: queryKeys.videos.all,
      })
      previous.forEach(([key, data]) => {
        if (includesHidden(key)) {
          queryClient.setQueryData(key, setHiddenInCache(data, id, isHidden))
        } else if (isHidden) {
          queryClient.setQueryData(key, removeVideoFromCache(data, id))
        }
      })
      return { previous }
    },
    onError: (_err, _vars, context) => {
      context?.previous.forEach(([key, data]) => queryClient.setQueryData(key, data))
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.categories.list() })
    },
  })
}
