import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Settings, UpdateSettingsDto } from '@shared/schemas/settings.schema'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { QUERY_STALE_TIMES } from '@/lib/query-cache'
import { setCachedFeedColumns } from '@/lib/feed-columns-cache'

export function useSettings() {
  return useQuery({
    queryKey: queryKeys.settings.all,
    queryFn: async () => {
      const settings = await api.get<Settings>('/settings')
      setCachedFeedColumns(settings.feedColumns)
      return settings
    },
    staleTime: QUERY_STALE_TIMES.settings,
  })
}

export function useUpdateSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (dto: UpdateSettingsDto) => api.patch<Settings>('/settings', dto),
    onSuccess: (settings) => {
      setCachedFeedColumns(settings.feedColumns)
      queryClient.setQueryData(queryKeys.settings.all, settings)
      queryClient.invalidateQueries({ queryKey: queryKeys.settings.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
    },
  })
}
