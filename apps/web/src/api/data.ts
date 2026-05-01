import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { Settings, UpdateSettingsDto } from '@shared/schemas/settings.schema'
import type { AppDump } from '@shared/schemas/data.schema'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'

export async function exportSettings(): Promise<Settings> {
  return api.get<Settings>('/data/export-settings')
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

export async function exportAll(): Promise<AppDump> {
  return api.get<AppDump>('/data/export-all')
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

export function useResetAll() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api.post<void>('/data/reset-all', {}),
    onSuccess: () => {
      queryClient.invalidateQueries()
    },
  })
}
