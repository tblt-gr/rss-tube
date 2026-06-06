import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query'
import type { Settings, UpdateSettingsDto } from '@shared/schemas/settings.schema'
import type { AppDump, ImportOptions, ImportSummary } from '@shared/schemas/data.schema'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { usePlayerStore } from '@/stores/player-store'
import { useSearchStore } from '@/stores/search-store'

function refreshAppData(queryClient: QueryClient) {
  usePlayerStore.getState().close()
  useSearchStore.getState().reset()

  const queryKeysToRefresh = [
    queryKeys.settings.all,
    queryKeys.channels.all,
    queryKeys.categories.all,
    queryKeys.globalFilters.all,
    queryKeys.playlists.all,
    queryKeys.videos.all,
    queryKeys.markers.all,
  ] as const

  queryKeysToRefresh.forEach((queryKey) => {
    queryClient.resetQueries({ queryKey })
  })
}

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
    mutationFn: ({ dump, importOptions }: { dump: AppDump; importOptions: ImportOptions }) =>
      api.post<ImportSummary>('/data/import-all', { ...dump, importOptions }),
    onSuccess: () => {
      refreshAppData(queryClient)
    },
  })
}

export function useResetAll() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api.post<void>('/data/reset-all', {}),
    onSuccess: () => {
      refreshAppData(queryClient)
    },
  })
}
