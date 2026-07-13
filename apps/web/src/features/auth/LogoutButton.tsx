import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { AUTH_ROUTES } from '@/lib/constants'
import { useAuthStore } from '@/stores/auth-store'
import { Button } from '@/components/ui/button/Button'

export function LogoutButton() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const logout = useAuthStore((s) => s.logout)
  const authEnabled = useAuthStore((s) => s.authEnabled)

  if (!authEnabled) return null

  async function handleLogout() {
    await logout()
    navigate(AUTH_ROUTES.login, { replace: true })
  }

  return (
    <Button type="button" variant="accent-red" onClick={handleLogout}>
      {t('authPage.logoutButton')}
    </Button>
  )
}
