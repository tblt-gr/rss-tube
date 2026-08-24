import { useShallow } from 'zustand/react/shallow'
import { useQueuePagination } from '@/hooks/use-queue-pagination'
import { selectPlayerView } from '@/stores/player-selectors'
import { usePlayerStore } from '@/stores/player-store'

export function usePlayerQueue() {
  useQueuePagination()
  return usePlayerStore(useShallow(selectPlayerView))
}
