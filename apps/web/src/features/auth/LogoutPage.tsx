import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { AUTH_ROUTES } from '@/lib/constants'
import { useAuthStore } from '@/stores/auth-store'

export function LogoutPage() {
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()

  useEffect(() => {
    logout().finally(() => navigate(AUTH_ROUTES.login, { replace: true }))
  }, [])

  return null
}
