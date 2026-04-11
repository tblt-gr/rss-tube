import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Settings, UpdateSettingsDto } from '@shared/schemas/settings.schema'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'

export function useSettings() {
  return useQuery({
    queryKey: queryKeys.settings.all,
    queryFn: () => api.get<Settings>('/settings'),
    staleTime: 5 * 60 * 1000,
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
