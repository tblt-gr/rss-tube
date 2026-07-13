import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/stores/auth-store'
import {
  AUTH_BANNER_SNOOZE_KEY,
  clearAuthBannerSnooze,
  isAuthBannerSnoozed,
  snoozeAuthBanner,
} from '@/lib/auth-banner-snooze'
import styles from './AuthDisabledBanner.module.css'

export function AuthDisabledBanner() {
  const { t } = useTranslation()
  const authEnabled = useAuthStore((s) => s.authEnabled)
  const [snoozed, setSnoozed] = useState(isAuthBannerSnoozed)

  useEffect(() => {
    if (!authEnabled) return
    clearAuthBannerSnooze()
    setSnoozed(false)
  }, [authEnabled])

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== AUTH_BANNER_SNOOZE_KEY) return
      setSnoozed(isAuthBannerSnoozed())
    }

    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  if (authEnabled || snoozed) return null

  const handleDismiss = () => {
    snoozeAuthBanner()
    setSnoozed(true)
  }

  return (
    <div role="status" className={styles.banner}>
      {t('authDisabledBanner.message')}
      <button
        className={styles.close}
        onClick={handleDismiss}
        aria-label={t('authDisabledBanner.close')}
      >
        ×
      </button>
    </div>
  )
}
