import { create } from 'zustand'

interface SearchStore {
  searchQuery: string
  setSearchQuery: (q: string) => void
  reset: () => void
}

export const useSearchStore = create<SearchStore>((set) => ({
  searchQuery: '',
  setSearchQuery: (q) => set({ searchQuery: q }),
  reset: () => set({ searchQuery: '' }),
}))
