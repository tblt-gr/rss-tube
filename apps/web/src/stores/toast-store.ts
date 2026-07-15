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
  title?: string
  action?: ToastAction
}

interface ToastStore {
  toasts: Toast[]
  push: (
    message: string,
    type?: 'success' | 'error',
    thumbnailUrl?: string,
    title?: string,
    action?: ToastAction,
    duration?: number,
  ) => void
  dismiss: (id: string) => void
}

let counter = 0
const timers = new Map<string, ReturnType<typeof setTimeout>>()

const DEFAULT_DURATION = 4300
export const HIDE_TOAST_DURATION = 8000

export const useToastStore = create<ToastStore>((set, get) => ({
  toasts: [],

  push: (message, type = 'success', thumbnailUrl, title, action, duration = DEFAULT_DURATION) => {
    const duplicate = get().toasts.find(
      (t) =>
        !t.isExiting &&
        t.message === message &&
        t.type === type &&
        t.thumbnailUrl === thumbnailUrl &&
        t.title === title,
    )

    const armExitTimer = (toastId: string) => {
      const existing = timers.get(toastId)
      if (existing !== undefined) clearTimeout(existing)
      const exitTimer = setTimeout(() => {
        timers.delete(toastId)
        get().dismiss(toastId)
      }, duration)
      timers.set(toastId, exitTimer)
    }

    if (duplicate) {
      armExitTimer(duplicate.id)
      return
    }

    const id = `toast-${++counter}`
    set((state) => ({
      toasts: [...state.toasts, { id, message, type, isExiting: false, thumbnailUrl, title, action }],
    }))
    armExitTimer(id)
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
