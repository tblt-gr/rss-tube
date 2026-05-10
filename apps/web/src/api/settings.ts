import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Settings, UpdateSettingsDto } from '@shared/schemas/settings.schema'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { QUERY_STALE_TIMES } from '@/lib/query-cache'

export function useSettings() {
  return useQuery({
    queryKey: queryKeys.settings.all,
    queryFn: () => api.get<Settings>('/settings'),
    staleTime: QUERY_STALE_TIMES.settings,
  })
}

export function useUpdateSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (dto: UpdateSettingsDto) => api.patch<Settings>('/settings', dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.settings.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
    },
  })
}
