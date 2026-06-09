import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/stores/auth-store'
import styles from './AuthDisabledBanner.module.css'

export function AuthDisabledBanner() {
  const { t } = useTranslation()
  const authEnabled = useAuthStore((s) => s.authEnabled)

  if (authEnabled) return null

  return (
    <div role="banner" className={styles.banner}>
      {t('authDisabledBanner.message')}
    </div>
  )
}
