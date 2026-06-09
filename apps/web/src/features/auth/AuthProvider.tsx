import { useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { getAuthStatus } from '@/api/auth'
import { useAuthStore } from '@/stores/auth-store'
import { setTokenProvider } from '@/lib/api'

interface AuthProviderProps {
  children: React.ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const initialize = useAuthStore((s) => s.initialize)
  const isInitialized = useAuthStore((s) => s.isInitialized)
  const accessToken = useAuthStore((s) => s.accessToken)
  const refreshAccessToken = useAuthStore((s) => s.refreshAccessToken)
  const authEnabled = useAuthStore((s) => s.authEnabled)
  const setupRequired = useAuthStore((s) => s.setupRequired)
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    setTokenProvider({
      getToken: () => useAuthStore.getState().accessToken,
      refreshToken: async () => {
        const newToken = await useAuthStore.getState().refreshAccessToken()
        if (!newToken && useAuthStore.getState().authEnabled) {
          navigate('/login', { replace: true })
        }
        return newToken
      },
    })
  }, [navigate])

  useEffect(() => {
    async function init() {
      try {
        const status = await getAuthStatus()
        initialize(status)

        if (!status.authEnabled) return

        if (status.setupRequired) {
          if (location.pathname !== '/setup') {
            navigate('/setup', { replace: true })
          }
          return
        }

        const token = await refreshAccessToken()
        if (!token) {
          if (location.pathname !== '/login') {
            navigate('/login', { replace: true })
          }
        }
      } catch {
        initialize({ setupRequired: false, authEnabled: false })
      }
    }

    if (!isInitialized) {
      init()
    }
  }, [isInitialized, initialize, navigate, location.pathname, refreshAccessToken])

  useEffect(() => {
    if (!isInitialized) return
    if (!authEnabled) return

    const isAuthRoute = location.pathname === '/login' || location.pathname === '/setup'

    if (setupRequired && location.pathname !== '/setup') {
      navigate('/setup', { replace: true })
      return
    }

    if (!setupRequired && accessToken && isAuthRoute) {
      navigate('/', { replace: true })
      return
    }

    if (!setupRequired && !accessToken && !isAuthRoute) {
      navigate('/login', { replace: true })
    }
  }, [isInitialized, authEnabled, setupRequired, accessToken, location.pathname, navigate])

  if (!isInitialized) {
    return null
  }

  return <>{children}</>
}
