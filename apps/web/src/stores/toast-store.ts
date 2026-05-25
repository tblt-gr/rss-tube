import { create } from 'zustand'

export interface ToastAction {
  label: string
  onClick: () => void
}

export interface Toast {
  id: string
  message: string
  type: 'success' | 'error'
  isExiting: boolean
  thumbnailUrl?: string
  action?: ToastAction
}

interface ToastStore {
  toasts: Toast[]
  push: (
    message: string,
    type?: 'success' | 'error',
    thumbnailUrl?: string,
    action?: ToastAction,
  ) => void
  dismiss: (id: string) => void
}

let counter = 0
const timers = new Map<string, ReturnType<typeof setTimeout>>()

export const useToastStore = create<ToastStore>((set, get) => ({
  toasts: [],

  push: (message, type = 'success', thumbnailUrl, action) => {
    const id = `toast-${++counter}`
    set((state) => ({
      toasts: [...state.toasts, { id, message, type, isExiting: false, thumbnailUrl, action }],
    }))

    const exitTimer = setTimeout(() => {
      timers.delete(id)
      get().dismiss(id)
    }, 4300)
    timers.set(id, exitTimer)
  },

  dismiss: (id) => {
    const existing = timers.get(id)
    if (existing !== undefined) {
      clearTimeout(existing)
      timers.delete(id)
    }

    set((state) => {
      if (!state.toasts.find((t) => t.id === id)) return state
      return { toasts: state.toasts.map((t) => (t.id === id ? { ...t, isExiting: true } : t)) }
    })

    const removeTimer = setTimeout(() => {
      timers.delete(id)
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }))
    }, 355)
    timers.set(id, removeTimer)
  },
}))
