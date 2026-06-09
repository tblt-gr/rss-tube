import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth-store'
import styles from './LogoutButton.module.css'

export function LogoutButton() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const logout = useAuthStore((s) => s.logout)
  const authEnabled = useAuthStore((s) => s.authEnabled)

  if (!authEnabled) return null

  async function handleLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <button type="button" className={styles.button} onClick={handleLogout}>
      {t('authPage.logoutButton')}
    </button>
  )
}
