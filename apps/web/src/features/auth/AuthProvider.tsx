import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { getAuthStatus } from '@/api/auth'
import { AUTH_ROUTES } from '@/lib/constants'
import { useAuthStore } from '@/stores/auth-store'
import { setTokenProvider } from '@/lib/api'
import { socket } from '@/lib/socket'

interface AuthProviderProps {
  children: React.ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const { t } = useTranslation()
  const [initError, setInitError] = useState(false)
  const initialize = useAuthStore((s) => s.initialize)
  const setInitialized = useAuthStore((s) => s.setInitialized)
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
          navigate(AUTH_ROUTES.login, { replace: true })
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

        if (!status.authEnabled) {
          setInitialized()
          return
        }

        if (status.setupRequired) {
          setInitialized()
          if (location.pathname !== AUTH_ROUTES.setup) {
            navigate(AUTH_ROUTES.setup, { replace: true })
          }
          return
        }

        const token = await refreshAccessToken()
        setInitialized()
        if (!token) {
          if (location.pathname !== AUTH_ROUTES.login) {
            navigate(AUTH_ROUTES.login, { replace: true })
          }
        }
      } catch {
        setInitError(true)
      }
    }

    if (!isInitialized) {
      init()
    }
  }, [isInitialized, initialize, setInitialized, navigate, location.pathname, refreshAccessToken])

  useEffect(() => {
    if (!isInitialized) return
    if (!authEnabled) return

    const isAuthRoute =
      location.pathname === AUTH_ROUTES.login || location.pathname === AUTH_ROUTES.setup

    if (setupRequired && location.pathname !== AUTH_ROUTES.setup) {
      navigate(AUTH_ROUTES.setup, { replace: true })
      return
    }

    if (!setupRequired && accessToken && isAuthRoute) {
      navigate('/', { replace: true })
      return
    }

    if (!setupRequired && !accessToken && !isAuthRoute) {
      navigate(AUTH_ROUTES.login, { replace: true })
    }
  }, [isInitialized, authEnabled, setupRequired, accessToken, location.pathname, navigate])

  useEffect(() => {
    if (!isInitialized) return
    if (!authEnabled || accessToken) {
      socket.connect()
    } else {
      socket.disconnect()
    }
  }, [isInitialized, authEnabled, accessToken])

  if (initError) return <p>{t('common.error')}</p>

  if (!isInitialized) {
    return null
  }

  return <>{children}</>
}
