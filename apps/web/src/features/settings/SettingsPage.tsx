import { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useCategories } from '@/api/categories'
import { useChannels } from '@/api/channels'
import { useGlobalFilters } from '@/api/global-filters'
import { Icon, type IconName } from '@/components/ui/icon/Icon'
import { useAuthStore } from '@/stores/auth-store'
import { useMediaQuery } from '@/hooks/use-media-query'
import { BREAKPOINT_QUERY } from '@/lib/breakpoints'
import { useSwipeNavigation, type SwipeDirection } from '@/hooks/use-swipe-navigation'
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
  const isMobile = useMediaQuery(BREAKPOINT_QUERY.md)
  const location = useLocation()
  const navigate = useNavigate()

  const tabs = useMemo(() => {
    const list: { path: string; labelKey: string; icon: IconName; count?: number }[] = [
      {
        path: '/settings/channels',
        labelKey: 'tabChannels',
        icon: 'subscriptions',
        count: channels?.length,
      },
      {
        path: '/settings/categories',
        labelKey: 'tabCategories',
        icon: 'category',
        count: categories?.length,
      },
      {
        path: '/settings/filters',
        labelKey: 'tabFilters',
        icon: 'tune',
        count: globalFilters?.length,
      },
      { path: '/settings/configurations', labelKey: 'tabConfig', icon: 'settings' },
    ]
    if (authEnabled)
      list.push({ path: '/settings/account', labelKey: 'tabAccount', icon: 'account' })
    return list
  }, [authEnabled, channels, categories, globalFilters])

  const currentTabIndex = tabs.findIndex((tab) => tab.path === location.pathname)

  const handleSettingsSwipe = useCallback(
    (direction: SwipeDirection) => {
      if (currentTabIndex < 0) return
      const nextIndex = direction === 'left' ? currentTabIndex + 1 : currentTabIndex - 1
      if (nextIndex < 0 || nextIndex >= tabs.length) return
      navigate(tabs[nextIndex].path)
    },
    [currentTabIndex, tabs, navigate],
  )

  useSwipeNavigation(handleSettingsSwipe, { enabled: isMobile && currentTabIndex >= 0 })

  const tabClass = ({ isActive }: { isActive: boolean }) =>
    isActive ? `${styles.tab} ${styles.tabActive}` : styles.tab

  return (
    <PageContainer sidebarOpen={sidebarOpen} mobileFlushTop className={styles.container}>
      <nav className={styles.tabBar} aria-label={t('settingsPage.ariaLabel')}>
        {tabs.map((tab) => (
          <NavLink
            key={tab.path}
            to={tab.path}
            aria-label={t(`settingsPage.${tab.labelKey}`)}
            className={tabClass}
          >
            <Icon name={tab.icon} aria-hidden />
            <span className={styles.tabLabel}>
              {t(`settingsPage.${tab.labelKey}`)}
              {tab.count != null && <span className={styles.tabCount}>({tab.count})</span>}
            </span>
          </NavLink>
        ))}
      </nav>
      <div className={styles.tabContent}>
        <Outlet />
      </div>
    </PageContainer>
  )
}
