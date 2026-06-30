import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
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
