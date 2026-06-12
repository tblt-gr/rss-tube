import { useTranslation } from 'react-i18next'
import { NavLink, Outlet } from 'react-router-dom'
import { Icon } from '@/components/ui/icon/Icon'
import { useAuthStore } from '@/stores/auth-store'
import styles from './SettingsPage.module.css'

interface SettingsPageProps {
  sidebarOpen?: boolean
}

export function SettingsPage({ sidebarOpen }: SettingsPageProps) {
  const { t } = useTranslation()
  const authEnabled = useAuthStore((s) => s.authEnabled)

  const tabClass = ({ isActive }: { isActive: boolean }) =>
    isActive ? `${styles.tab} ${styles.tabActive}` : styles.tab

  return (
    <div className={sidebarOpen ? styles.containerWithMenu : styles.container}>
      <nav className={styles.tabBar} aria-label={t('settingsPage.ariaLabel')}>
        <NavLink
          to="/settings/channels"
          aria-label={t('settingsPage.tabChannels')}
          className={tabClass}
        >
          <Icon name="tune" aria-hidden />
          <span className={styles.tabLabel}>{t('settingsPage.tabChannels')}</span>
        </NavLink>
        <NavLink
          to="/settings/categories"
          aria-label={t('settingsPage.tabCategories')}
          className={tabClass}
        >
          <Icon name="category" aria-hidden />
          <span className={styles.tabLabel}>{t('settingsPage.tabCategories')}</span>
        </NavLink>
        <NavLink
          to="/settings/filters"
          aria-label={t('settingsPage.tabFilters')}
          className={tabClass}
        >
          <Icon name="sort" aria-hidden />
          <span className={styles.tabLabel}>{t('settingsPage.tabFilters')}</span>
        </NavLink>
        <NavLink
          to="/settings/configurations"
          aria-label={t('settingsPage.tabConfig')}
          className={tabClass}
        >
          <Icon name="new-releases" aria-hidden />
          <span className={styles.tabLabel}>{t('settingsPage.tabConfig')}</span>
        </NavLink>
        {authEnabled && (
          <NavLink
            to="/settings/account"
            aria-label={t('settingsPage.tabAccount')}
            className={tabClass}
          >
            <Icon name="account" aria-hidden />
            <span className={styles.tabLabel}>{t('settingsPage.tabAccount')}</span>
          </NavLink>
        )}
      </nav>
      <div className={styles.tabContent}>
        <Outlet />
      </div>
    </div>
  )
}
