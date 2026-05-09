import { create } from 'zustand'

interface SearchStore {
  searchQuery: string
  setSearchQuery: (q: string) => void
  searchPlaceholder: string | null
  setSearchPlaceholder: (p: string | null) => void
  reset: () => void
}

export const useSearchStore = create<SearchStore>((set) => ({
  searchQuery: '',
  setSearchQuery: (q) => set({ searchQuery: q }),
  searchPlaceholder: null,
  setSearchPlaceholder: (p) => set({ searchPlaceholder: p }),
  reset: () => set({ searchQuery: '', searchPlaceholder: null }),
}))
