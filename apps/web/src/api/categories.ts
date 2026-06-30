import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  Category,
  CreateCategoryDto,
  ReorderCategoriesDto,
  SetCategoryChannelsDto,
  SetCategoryMuteDto,
  UpdateCategoryDto,
} from '@shared/schemas/category.schema'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { QUERY_STALE_TIMES } from '@/lib/query-cache'

function reorderCategories(
  categories: Category[],
  orderedIds: ReorderCategoriesDto['orderedIds'],
): Category[] {
  const categoryById = new Map(categories.map((category) => [category.id, category]))

  return orderedIds
    .map((id, index) => {
      const category = categoryById.get(id)
      if (!category) return null
      return { ...category, position: index }
    })
    .filter((category): category is Category => category !== null)
}

export function useCategories(params?: { q?: string; hideWatched?: boolean }) {
  const search = new URLSearchParams()
  if (params?.q) search.set('q', params.q)
  if (params?.hideWatched) search.set('hideWatched', 'true')
  const queryString = search.toString()

  return useQuery({
    queryKey: queryKeys.categories.list(params),
    queryFn: () => api.get<Category[]>(`/categories${queryString ? `?${queryString}` : ''}`),
    staleTime: QUERY_STALE_TIMES.stableResource,
    placeholderData: keepPreviousData,
  })
}

export function useCreateCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (dto: CreateCategoryDto) => api.post<Category>('/categories', dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.categories.list() })
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.all })
    },
  })
}

export function useUpdateCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...dto }: UpdateCategoryDto & { id: number }) =>
      api.patch<Category>(`/categories/${id}`, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.categories.list() })
    },
  })
}

export function useDeleteCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/categories/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.categories.list() })
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.all })
    },
  })
}

export function useReorderCategories() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (dto: ReorderCategoriesDto) => api.patch<void>('/categories/reorder', dto),
    onMutate: async ({ orderedIds }) => {
      const queryKey = queryKeys.categories.list()
      await queryClient.cancelQueries({ queryKey })
      const previous = queryClient.getQueryData<Category[]>(queryKey)
      queryClient.setQueryData<Category[]>(queryKey, (old) => {
        if (!old) return old
        return reorderCategories(old, orderedIds)
      })
      return { previous, queryKey }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(context.queryKey, context.previous)
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.categories.list() })
    },
  })
}

export function useSetCategoryMute() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...dto }: SetCategoryMuteDto & { id: number }) =>
      api.patch<Category>(`/categories/${id}/mute`, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.categories.list() })
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
    },
  })
}

export function useSetCategoryChannels() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...dto }: SetCategoryChannelsDto & { id: number }) =>
      api.patch<void>(`/categories/${id}/channels`, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.categories.list() })
      queryClient.invalidateQueries({ queryKey: queryKeys.channels.all })
    },
  })
}
