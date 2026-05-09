import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useLocation } from 'react-router-dom'
import { useRefresh } from '@/hooks/use-refresh'
import { usePlayerStore, PLAYER_STATE } from '@/stores/player-store'
import { useSearchStore } from '@/stores/search-store'
import { SearchBar } from '@/components/ui/search-bar/SearchBar'
import { Icon } from '../../ui/icon/Icon'
import styles from './Header.module.css'

const noop = () => {}

interface HeaderProps {
  onMenuToggle: () => void
}

export function Header({ onMenuToggle }: HeaderProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()

  const searchQuery = useSearchStore((s) => s.searchQuery)
  const setSearchQuery = useSearchStore((s) => s.setSearchQuery)
  const searchPlaceholder = useSearchStore((s) => s.searchPlaceholder)

  const { trigger, isRefreshing, progress, error, clearError } = useRefresh()

  const playerState = usePlayerStore((s) => s.playerState)
  const minimize = usePlayerStore((s) => s.minimize)

  const hideSearchBar =
    location.pathname === '/' ||
    location.pathname === '/settings' ||
    location.pathname.startsWith('/settings/')

  const isMarkersPage = location.pathname === '/markers'

  useEffect(() => {
    if (!error) return
    const timer = setTimeout(clearError, 5000)
    return () => clearTimeout(timer)
  }, [error, clearError])

  const progressPercent = progress.total > 0 ? (progress.current / progress.total) * 100 : 0

  return (
    <>
      <div
        className={`${styles.progressBar}${isRefreshing ? ` ${styles.visible}` : ''}`}
        style={{ width: `${progressPercent}%` }}
      />
      <header className={styles.header}>
        <div className={styles.leftGroup}>
          <button
            className={styles.iconButton}
            aria-label={t('header.menuButton')}
            onClick={onMenuToggle}
          >
            <Icon name="menu" aria-hidden />
          </button>

          <a
            className={styles.logo}
            href="https://www.youtube.com"
            target="_blank"
            rel="noopener noreferrer"
          >
            <img src="/icons/RssTube-logo.png" alt="YouTube" />
          </a>

          <button
            className={styles.iconButton}
            title={t('header.refreshButton')}
            aria-label={t('header.refreshButton')}
            onClick={trigger}
            disabled={isRefreshing}
          >
            <Icon name="refresh" spinning={isRefreshing} aria-hidden />
          </button>
        </div>

        {!hideSearchBar && (
          <div className={styles.searchContainer}>
            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder={searchPlaceholder ?? t('search.placeholder')}
              ariaLabel={searchPlaceholder ?? t('search.ariaLabel')}
              clearAriaLabel={t('search.clearAriaLabel')}
              submitAriaLabel={t('search.submitAriaLabel')}
              onSearch={isMarkersPage ? noop : undefined}
            />
          </div>
        )}

        <div className={styles.rightGroup}>
          <button
            className={styles.iconButton}
            title={t('header.settingsButton')}
            aria-label={t('header.settingsButton')}
            onClick={() => {
              if (playerState === PLAYER_STATE.FULLSCREEN) minimize()
              navigate('/settings/channels')
            }}
          >
            <Icon name="settings" aria-hidden />
          </button>
        </div>
      </header>

      {error && (
        <button role="alert" className={styles.errorToast} onClick={clearError}>
          {error}
        </button>
      )}
    </>
  )
}
