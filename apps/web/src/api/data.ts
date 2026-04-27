import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { Settings, UpdateSettingsDto } from '@shared/schemas/settings.schema'
import type { AppDump } from '@shared/schemas/data.schema'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'

export function useExportSettings() {
  return useMutation({
    mutationFn: () => api.get<Settings>('/data/export-settings'),
  })
}

export function useImportSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (dto: UpdateSettingsDto) => api.post<Settings>('/data/import-settings', dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.settings.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.videos.all })
    },
  })
}

export function useExportAll() {
  return useMutation({
    mutationFn: () => api.get<AppDump>('/data/export-all'),
  })
}

export function useImportAll() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (dump: AppDump) => api.post<void>('/data/import-all', dump),
    onSuccess: () => {
      queryClient.invalidateQueries()
    },
  })
}
