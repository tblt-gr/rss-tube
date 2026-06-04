import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { QUERY_STALE_TIMES } from '@/lib/query-cache'
import type {
  CloseSessionDto,
  HeartbeatSessionDto,
  HistoryListResponse,
  OpenSessionDto,
  OpenSessionResponse,
} from '@shared/schemas/watch-session.schema'
import { DEFAULT_PAGE_LIMIT } from '@shared/constants'

type HistoryPaginatedParams = {
  q?: string
  period?: 'today' | 'week' | 'month' | 'all'
}

function buildHistorySearchParams(
  params: HistoryPaginatedParams & { page: number; limit: number },
) {
  const entries = Object.entries(params).filter(([_, value]) => value !== undefined && value !== '')
  return new URLSearchParams(entries.map(([key, value]) => [key, String(value)])).toString()
}

export function useHistory(params: HistoryPaginatedParams = {}) {
  const query = useInfiniteQuery({
    queryKey: queryKeys.history.paginated(params),
    queryFn: ({ pageParam }) =>
      api.get<HistoryListResponse>(
        `/history?${buildHistorySearchParams({ page: pageParam, limit: DEFAULT_PAGE_LIMIT, ...params })}`,
      ),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined,
    staleTime: QUERY_STALE_TIMES.history,
  })

  return {
    ...query,
    items: query.data?.pages.flatMap((page) => page.items) ?? [],
  }
}

export function useOpenWatchSession() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (dto: OpenSessionDto) => api.post<OpenSessionResponse>('/history/sessions', dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.history.paginated() })
    },
  })
}

export function useHeartbeatSession() {
  return useMutation({
    mutationFn: ({ sessionId, ...dto }: { sessionId: number } & HeartbeatSessionDto) =>
      api.patch<void>(`/history/sessions/${sessionId}/heartbeat`, dto),
  })
}

export function useCloseWatchSession() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ sessionId, ...dto }: { sessionId: number } & CloseSessionDto) =>
      api.patch<void>(`/history/sessions/${sessionId}/close`, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.history.paginated() })
    },
  })
}

export function useRemoveFromHistory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (videoId: number) => api.delete<void>(`/history/videos/${videoId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.history.paginated() })
    },
  })
}

export function useClearHistory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api.delete<void>('/history'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.history.paginated() })
    },
  })
}
