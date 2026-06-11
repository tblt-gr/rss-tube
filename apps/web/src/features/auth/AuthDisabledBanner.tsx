import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/stores/auth-store'
import styles from './AuthDisabledBanner.module.css'

export function AuthDisabledBanner() {
  const { t } = useTranslation()
  const authEnabled = useAuthStore((s) => s.authEnabled)
  const [dismissed, setDismissed] = useState(false)

  if (authEnabled || dismissed) return null

  return (
    <div role="banner" className={styles.banner}>
      {t('authDisabledBanner.message')}
      <button
        className={styles.close}
        onClick={() => setDismissed(true)}
        aria-label={t('authDisabledBanner.close')}
      >
        ×
      </button>
    </div>
  )
}
