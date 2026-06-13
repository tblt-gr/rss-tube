import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from './auth-store'
import * as authApi from '@/api/auth'
import { ApiError } from '@/lib/api'

vi.mock('@/api/auth', () => ({
  refreshToken: vi.fn(),
  logout: vi.fn(),
}))

const mockRefreshToken = vi.mocked(authApi.refreshToken)
const mockLogout = vi.mocked(authApi.logout)

function resetStore() {
  useAuthStore.setState({
    accessToken: null,
    authEnabled: true,
    setupRequired: false,
    isInitialized: false,
    isRefreshing: false,
    pendingRefresh: null,
  })
}

describe('auth-store', () => {
  beforeEach(() => {
    resetStore()
    vi.clearAllMocks()
  })

  describe('initialize', () => {
    it('sets authEnabled and setupRequired from status without marking initialized', () => {
      useAuthStore.getState().initialize({ authEnabled: true, setupRequired: true, totpEnabled: false })

      const state = useAuthStore.getState()
      expect(state.authEnabled).toBe(true)
      expect(state.setupRequired).toBe(true)
      expect(state.isInitialized).toBe(false)
    })

    it('sets authEnabled: false when auth is disabled', () => {
      useAuthStore.getState().initialize({ authEnabled: false, setupRequired: false, totpEnabled: false })

      expect(useAuthStore.getState().authEnabled).toBe(false)
    })
  })

  describe('setInitialized', () => {
    it('marks store as initialized', () => {
      useAuthStore.getState().setInitialized()
      expect(useAuthStore.getState().isInitialized).toBe(true)
    })
  })

  describe('setAccessToken', () => {
    it('stores the access token', () => {
      useAuthStore.getState().setAccessToken('test.jwt.token')
      expect(useAuthStore.getState().accessToken).toBe('test.jwt.token')
    })

    it('clears access token when null', () => {
      useAuthStore.getState().setAccessToken('test.jwt.token')
      useAuthStore.getState().setAccessToken(null)
      expect(useAuthStore.getState().accessToken).toBeNull()
    })
  })

  describe('setSetupComplete', () => {
    it('clears setupRequired', () => {
      useAuthStore.setState({ setupRequired: true })

      useAuthStore.getState().setSetupComplete()

      expect(useAuthStore.getState().setupRequired).toBe(false)
    })
  })

  describe('logout', () => {
    it('calls logout API and clears access token', async () => {
      mockLogout.mockResolvedValue(undefined)
      useAuthStore.getState().setAccessToken('some.token')

      await useAuthStore.getState().logout()

      expect(mockLogout).toHaveBeenCalled()
      expect(useAuthStore.getState().accessToken).toBeNull()
    })

    it('clears access token even when API fails', async () => {
      mockLogout.mockRejectedValue(new Error('Network error'))
      useAuthStore.getState().setAccessToken('some.token')

      await useAuthStore.getState().logout()

      expect(useAuthStore.getState().accessToken).toBeNull()
    })
  })

  describe('refreshAccessToken', () => {
    it('sets access token on success', async () => {
      mockRefreshToken.mockResolvedValue({ accessToken: 'new.jwt.token' })

      const token = await useAuthStore.getState().refreshAccessToken()

      expect(token).toBe('new.jwt.token')
      expect(useAuthStore.getState().accessToken).toBe('new.jwt.token')
    })

    it('returns null and clears token on 401', async () => {
      useAuthStore.setState({ accessToken: 'stale.token' })
      mockRefreshToken.mockRejectedValue(new ApiError('Unauthorized', 401))

      const token = await useAuthStore.getState().refreshAccessToken()

      expect(token).toBeNull()
      expect(useAuthStore.getState().accessToken).toBeNull()
    })

    it('returns null but keeps the token on a network error', async () => {
      useAuthStore.setState({ accessToken: 'current.token' })
      mockRefreshToken.mockRejectedValue(new Error('Network error'))

      const token = await useAuthStore.getState().refreshAccessToken()

      expect(token).toBeNull()
      expect(useAuthStore.getState().accessToken).toBe('current.token')
    })

    it('deduplicates concurrent refresh calls', async () => {
      let resolveRefresh: (value: { accessToken: string }) => void
      const refreshPromise = new Promise<{ accessToken: string }>((resolve) => {
        resolveRefresh = resolve
      })
      mockRefreshToken.mockReturnValue(refreshPromise)

      const p1 = useAuthStore.getState().refreshAccessToken()
      const p2 = useAuthStore.getState().refreshAccessToken()

      resolveRefresh!({ accessToken: 'new.token' })

      const [t1, t2] = await Promise.all([p1, p2])

      expect(mockRefreshToken).toHaveBeenCalledTimes(1)
      expect(t1).toBe('new.token')
      expect(t2).toBe('new.token')
    })
  })
})
