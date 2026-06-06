import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query'
import type { Settings, UpdateSettingsDto } from '@shared/schemas/settings.schema'
import type { AppDump, ImportOptions, ImportSummary } from '@shared/schemas/data.schema'
import { api, ApiError } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { usePlayerStore } from '@/stores/player-store'
import { useSearchStore } from '@/stores/search-store'

export function refreshAppData(queryClient: QueryClient) {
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

export async function importAllStream(
  dump: AppDump,
  importOptions: ImportOptions,
  onProgress: (type: string, data: Partial<ImportSummary>) => void,
): Promise<ImportSummary> {
  const response = await api.postRaw('/data/import-all-stream', { ...dump, importOptions })

  if (!response.ok) {
    const body = await response.json().catch(() => ({ message: response.statusText }))
    throw new ApiError(
      typeof body.message === 'string' ? body.message : `HTTP ${response.status}`,
      response.status,
    )
  }

  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let summary: ImportSummary | null = null

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (!done) {
        buffer += decoder.decode(value, { stream: true })
      } else {
        buffer += decoder.decode()
      }
      const chunks = buffer.split('\n\n')
      buffer = done ? '' : (chunks.pop() ?? '')
      for (const chunk of chunks) {
        const eventMatch = chunk.match(/^event: (.+)$/m)
        const dataMatch = chunk.match(/^data: (.+)$/m)
        if (!eventMatch || !dataMatch) continue
        const event = eventMatch[1].trim()
        const data = JSON.parse(dataMatch[1]) as Record<string, unknown>
        if (event === 'complete') {
          summary = data as ImportSummary
        } else if (event === 'error') {
          throw new Error(typeof data['message'] === 'string' ? data['message'] : 'Import failed')
        } else if (event === 'progress') {
          const { type, ...partial } = data
          onProgress(type as string, partial as Partial<ImportSummary>)
        }
      }
      if (done) break
    }
  } finally {
    reader.cancel()
  }

  if (!summary) throw new Error('Import stream ended without completion')
  return summary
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
