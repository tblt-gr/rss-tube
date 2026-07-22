import { create } from 'zustand'

export interface RefreshTarget {
  channelId?: string
  categoryId?: number
}

interface RefreshStore {
  isRefreshing: boolean
  progress: { current: number; total: number }
  error: string | null
  target: RefreshTarget
  start: (target: RefreshTarget) => void
  setProgress: (current: number, total: number) => void
  stop: () => void
  setError: (error: string | null) => void
}

export const useRefreshStore = create<RefreshStore>((set) => ({
  isRefreshing: false,
  progress: { current: 0, total: 0 },
  error: null,
  target: {},

  start: (target) =>
    set({ isRefreshing: true, error: null, target, progress: { current: 0, total: 0 } }),
  setProgress: (current, total) => set({ isRefreshing: true, progress: { current, total } }),
  stop: () => set({ isRefreshing: false, progress: { current: 0, total: 0 } }),
  setError: (error) => set({ error }),
}))
