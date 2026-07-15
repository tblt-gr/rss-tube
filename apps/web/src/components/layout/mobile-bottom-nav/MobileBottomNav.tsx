import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'
import { Icon, type IconName } from '@/components/ui/icon/Icon'
import { MAIN_NAV_PATHS } from '@/lib/constants'
import styles from './MobileBottomNav.module.css'

interface NavItem {
  path: (typeof MAIN_NAV_PATHS)[number]
  icon: IconName
  labelKey: string
}

const NAV_ITEMS: NavItem[] = [
  { path: '/', icon: 'home', labelKey: 'sidebar.homeLink' },
  { path: '/subscriptions', icon: 'subscriptions', labelKey: 'sidebar.subscriptionsLink' },
  { path: '/playlists', icon: 'playlist', labelKey: 'sidebar.playlistsLink' },
  { path: '/markers', icon: 'marker', labelKey: 'sidebar.markersLink' },
  { path: '/history', icon: 'history', labelKey: 'sidebar.historyLink' },
  { path: '/statistics', icon: 'bar-chart', labelKey: 'sidebar.stats' },
]

function isItemActive(itemPath: string, pathname: string): boolean {
  if (itemPath === '/subscriptions') {
    return pathname === '/subscriptions' || pathname.startsWith('/subscriptions/')
  }
  return pathname === itemPath
}

export function MobileBottomNav() {
  const { t } = useTranslation()
  const { pathname } = useLocation()

  return (
    <nav className={styles.nav} aria-label={t('sidebar.navAriaLabel')}>
      {NAV_ITEMS.map((item) => {
        const active = isItemActive(item.path, pathname)
        const label = t(item.labelKey)
        return (
          <Link
            key={item.path}
            to={item.path}
            className={`${styles.item}${active ? ` ${styles.itemActive}` : ''}`}
            aria-current={active ? 'page' : undefined}
            aria-label={label}
          >
            <Icon name={item.icon} aria-hidden />
            <span className={styles.label}>{label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
