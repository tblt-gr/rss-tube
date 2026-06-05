import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import type { StatsPeriod, StatsResponse } from '@shared/schemas/stats.schema'

export function useStats(period: StatsPeriod) {
  return useQuery({
    queryKey: queryKeys.stats.detail(period),
    queryFn: () => api.get<StatsResponse>(`/stats?period=${period}`),
    staleTime: 2 * 60 * 1000,
  })
}
