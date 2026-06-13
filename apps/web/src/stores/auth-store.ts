import { create } from 'zustand'
import type { AuthStatusResponse } from '@shared/schemas/auth.schema'
import { logout as apiLogout, refreshToken as apiRefreshToken } from '@/api/auth'
import { ApiError } from '@/lib/api'

interface AuthStore {
  accessToken: string | null
  authEnabled: boolean
  setupRequired: boolean
  isInitialized: boolean
  isRefreshing: boolean
  pendingRefresh: Promise<string | null> | null

  setAuthStatus: (status: AuthStatusResponse) => void
  setAccessToken: (token: string | null) => void
  setSetupComplete: () => void
  logout: () => Promise<void>
  refreshAccessToken: () => Promise<string | null>
  initialize: (status: AuthStatusResponse) => void
  setInitialized: () => void
}

export const useAuthStore = create<AuthStore>((set, get) => ({
  accessToken: null,
  authEnabled: true,
  setupRequired: false,
  isInitialized: false,
  isRefreshing: false,
  pendingRefresh: null,

  setAuthStatus: (status) => {
    set({ authEnabled: status.authEnabled, setupRequired: status.setupRequired })
  },

  setAccessToken: (token) => {
    set({ accessToken: token })
  },

  setSetupComplete: () => {
    set({ setupRequired: false })
  },

  initialize: (status) => {
    set({
      authEnabled: status.authEnabled,
      setupRequired: status.setupRequired,
    })
  },

  setInitialized: () => {
    set({ isInitialized: true })
  },

  logout: async () => {
    try {
      await apiLogout()
    } catch {}
    set({ accessToken: null })
  },

  refreshAccessToken: (): Promise<string | null> => {
    const state = get()

    if (state.pendingRefresh) {
      return state.pendingRefresh
    }

    const refresh = apiRefreshToken()
      .then((res) => {
        set({ accessToken: res.accessToken, pendingRefresh: null })
        return res.accessToken
      })
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 401) {
          set({ accessToken: null, pendingRefresh: null })
        } else {
          set({ pendingRefresh: null })
        }
        return null
      })

    set({ pendingRefresh: refresh })
    return refresh
  },
}))
