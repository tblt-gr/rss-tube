import { useTranslation } from 'react-i18next'
import { NavLink, Outlet } from 'react-router-dom'
import { useCategories } from '@/api/categories'
import { useChannels } from '@/api/channels'
import { useGlobalFilters } from '@/api/global-filters'
import { Icon } from '@/components/ui/icon/Icon'
import { useAuthStore } from '@/stores/auth-store'
import { PageContainer } from '@/components/layout/page-container/PageContainer'
import styles from './SettingsPage.module.css'

interface SettingsPageProps {
  sidebarOpen?: boolean
}

export function SettingsPage({ sidebarOpen }: SettingsPageProps) {
  const { t } = useTranslation()
  const authEnabled = useAuthStore((s) => s.authEnabled)
  const { data: channels } = useChannels()
  const { data: categories } = useCategories()
  const { data: globalFilters } = useGlobalFilters()

  const tabClass = ({ isActive }: { isActive: boolean }) =>
    isActive ? `${styles.tab} ${styles.tabActive}` : styles.tab

  return (
    <PageContainer sidebarOpen={sidebarOpen} mobileFlushTop className={styles.container}>
      <nav className={styles.tabBar} aria-label={t('settingsPage.ariaLabel')}>
        <NavLink
          to="/settings/channels"
          aria-label={t('settingsPage.tabChannels')}
          className={tabClass}
        >
          <Icon name="subscriptions" aria-hidden />
          <span className={styles.tabLabel}>
            {t('settingsPage.tabChannels')}
            {channels && <span className={styles.tabCount}>({channels.length})</span>}
          </span>
        </NavLink>
        <NavLink
          to="/settings/categories"
          aria-label={t('settingsPage.tabCategories')}
          className={tabClass}
        >
          <Icon name="category" aria-hidden />
          <span className={styles.tabLabel}>
            {t('settingsPage.tabCategories')}
            {categories && <span className={styles.tabCount}>({categories.length})</span>}
          </span>
        </NavLink>
        <NavLink
          to="/settings/filters"
          aria-label={t('settingsPage.tabFilters')}
          className={tabClass}
        >
          <Icon name="tune" aria-hidden />
          <span className={styles.tabLabel}>
            {t('settingsPage.tabFilters')}
            {globalFilters && <span className={styles.tabCount}>({globalFilters.length})</span>}
          </span>
        </NavLink>
        <NavLink
          to="/settings/configurations"
          aria-label={t('settingsPage.tabConfig')}
          className={tabClass}
        >
          <Icon name="settings" aria-hidden />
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
    </PageContainer>
  )
}
