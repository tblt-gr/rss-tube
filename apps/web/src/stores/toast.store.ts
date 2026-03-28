import { create } from 'zustand'

export interface Toast {
  id: string
  message: string
  type: 'success' | 'error'
  isExiting: boolean
}

interface ToastStore {
  toasts: Toast[]
  push: (message: string, type?: 'success' | 'error') => void
  dismiss: (id: string) => void
}

let counter = 0

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],

  push: (message, type = 'success') => {
    const id = `toast-${++counter}`
    set((state) => ({
      toasts: [...state.toasts, { id, message, type, isExiting: false }],
    }))

    setTimeout(() => {
      set((state) => ({
        toasts: state.toasts.map((t) => (t.id === id ? { ...t, isExiting: true } : t)),
      }))
      setTimeout(() => {
        set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }))
      }, 355)
    }, 4300)
  },

  dismiss: (id) => {
    set((state) => ({
      toasts: state.toasts.map((t) => (t.id === id ? { ...t, isExiting: true } : t)),
    }))
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }))
    }, 355)
  },
}))
