import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { QUERY_STALE_TIMES } from '@/lib/query-cache'
import type {
  GlobalFilter,
  CreateGlobalFilterDto,
  UpdateGlobalFilterDto,
} from '@shared/schemas/global-filter.schema'

export function useGlobalFilters() {
  return useQuery({
    queryKey: queryKeys.globalFilters.all,
    queryFn: () => api.get<GlobalFilter[]>('/global-filters'),
    staleTime: QUERY_STALE_TIMES.filters,
  })
}

export function useCreateGlobalFilter() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (dto: CreateGlobalFilterDto) => api.post<GlobalFilter>('/global-filters', dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.globalFilters.all })
    },
  })
}

export function useUpdateGlobalFilter() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, dto }: { id: number; dto: UpdateGlobalFilterDto }) =>
      api.patch<GlobalFilter>(`/global-filters/${id}`, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.globalFilters.all })
    },
  })
}

export function useDeleteGlobalFilter() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/global-filters/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.globalFilters.all })
    },
  })
}
