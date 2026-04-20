import { useTranslation } from 'react-i18next'
import { NavLink, Outlet } from 'react-router-dom'
import { Icon } from '@/components/ui/icon/Icon'
import styles from './SettingsPage.module.css'

interface SettingsPageProps {
  sidebarOpen?: boolean
}

export function SettingsPage({ sidebarOpen }: SettingsPageProps) {
  const { t } = useTranslation()

  const tabClass = ({ isActive }: { isActive: boolean }) =>
    isActive ? `${styles.tab} ${styles.tabActive}` : styles.tab

  return (
    <div className={sidebarOpen ? styles.containerWithMenu : styles.container}>
      <nav className={styles.tabBar} aria-label={t('settingsPage.ariaLabel')}>
        <NavLink to="/settings/channels" className={tabClass}>
          <Icon name="tune" aria-hidden />
          {t('settingsPage.tabChannels')}
        </NavLink>
        <NavLink to="/settings/categories" className={tabClass}>
          <Icon name="category" aria-hidden />
          {t('settingsPage.tabCategories')}
        </NavLink>
        <NavLink to="/settings/configurations" className={tabClass}>
          <Icon name="new-releases" aria-hidden />
          {t('settingsPage.tabConfig')}
        </NavLink>
        <NavLink to="/settings/filters" className={tabClass}>
          <Icon name="sort" aria-hidden />
          {t('settingsPage.tabFilters')}
        </NavLink>
      </nav>
      <div className={styles.tabContent}>
        <Outlet />
      </div>
    </div>
  )
}
