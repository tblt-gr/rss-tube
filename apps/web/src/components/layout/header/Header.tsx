import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useMatch, useNavigate } from 'react-router'
import { useRefresh } from '@/hooks/use-refresh'
import { useDebounce } from '@/hooks/use-debounce'
import { PLAYER_STATE, usePlayerStore } from '@/stores/player-store'
import { useSearchStore } from '@/stores/search-store'
import { SearchBar } from '@/components/ui/search-bar/SearchBar'
import { Logo } from '@/components/ui/logo/Logo'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { ProgressBar } from '@/components/ui/progress-bar/ProgressBar'
import styles from './Header.module.css'

const noop = () => {}

interface HeaderProps {
  onMenuToggle: () => void
  activeCategoryId?: number | null
}

export function Header({ onMenuToggle, activeCategoryId = null }: HeaderProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()

  const searchQuery = useSearchStore((s) => s.searchQuery)
  const setSearchQuery = useSearchStore((s) => s.setSearchQuery)
  const searchPlaceholder = useSearchStore((s) => s.searchPlaceholder)
  const [inputValue, setInputValue] = useState('')
  const debouncedInput = useDebounce(inputValue, 300)

  useEffect(() => {
    setSearchQuery(debouncedInput)
  }, [debouncedInput, setSearchQuery])

  useEffect(() => {
    if (searchQuery === '') setInputValue('')
  }, [searchQuery])

  const handleInputChange = (v: string) => {
    setInputValue(v)
    if (v === '') setSearchQuery('')
  }

  const { trigger, isRefreshing, progress, error, clearError } = useRefresh()

  const playerState = usePlayerStore((s) => s.playerState)
  const minimize = usePlayerStore((s) => s.minimize)

  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)

  const hideSearchBar =
    location.pathname === '/' ||
    location.pathname === '/settings' ||
    (location.pathname.startsWith('/settings/') && location.pathname !== '/settings/channels')

  const isMarkersPage = location.pathname === '/markers'
  const isSubscriptionsPage = location.pathname === '/subscriptions'
  const isSubscriptionsFeed = isSubscriptionsPage || location.pathname.startsWith('/subscriptions/')
  const isHomePage = location.pathname === '/'
  const channelMatch = useMatch('/channel/:id')
  const channelId = channelMatch?.params.id
  const showRefreshButton = isSubscriptionsFeed || isHomePage || Boolean(channelId)
  const isSettingsPage =
    location.pathname === '/settings' || location.pathname.startsWith('/settings/')

  useEffect(() => {
    if (!error) return
    const timer = setTimeout(clearError, 5000)
    return () => clearTimeout(timer)
  }, [error, clearError])

  useEffect(() => {
    if (hideSearchBar) setMobileSearchOpen(false)
  }, [hideSearchBar])

  const progressPercent = progress.total > 0 ? (progress.current / progress.total) * 100 : 0

  function closeMobileSearch() {
    setMobileSearchOpen(false)
    setInputValue('')
    setSearchQuery('')
  }

  return (
    <>
      <ProgressBar
        value={progressPercent}
        className={[styles.progressBar, isRefreshing && styles.visible].filter(Boolean).join(' ')}
        aria-label={t('header.refreshProgress')}
        aria-valuenow={progress.current}
        aria-valuemax={progress.total}
      />
      <header
        className={[styles.header, !isSettingsPage && styles.glass].filter(Boolean).join(' ')}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && mobileSearchOpen) closeMobileSearch()
        }}
      >
        {mobileSearchOpen ? (
          <div className={styles.mobileSearchOverlay}>
            <IconButton
              icon="chevron-left"
              label={t('header.backButton')}
              onClick={closeMobileSearch}
            />
            <div className={styles.mobileSearchOverlaySearch}>
              <SearchBar
                value={inputValue}
                onChange={handleInputChange}
                placeholder={searchPlaceholder ?? t('search.placeholder')}
                ariaLabel={searchPlaceholder ?? t('search.ariaLabel')}
                clearAriaLabel={t('search.clearAriaLabel')}
                submitAriaLabel={t('search.submitAriaLabel')}
                onSearch={isMarkersPage ? noop : undefined}
                autoFocus
              />
            </div>
          </div>
        ) : (
          <>
            <div className={styles.leftGroup}>
              {location.pathname !== '/' && (
                <IconButton
                  icon="arrow-left"
                  label={t('header.navigateBack')}
                  className={styles.backButton}
                  onClick={() => navigate(-1)}
                />
              )}

              <IconButton
                icon="menu"
                label={t('header.menuButton')}
                className={styles.menuButton}
                onClick={onMenuToggle}
              />

              <Link
                className={styles.logo}
                to="/"
                onClick={() => {
                  if (playerState === PLAYER_STATE.FULLSCREEN) minimize()
                }}
              >
                <Logo className={styles.mark} />
              </Link>

              {showRefreshButton && (
                <IconButton
                  icon="refresh"
                  label={t('header.refreshButton')}
                  onClick={() =>
                    trigger(
                      channelId
                        ? { channelId }
                        : activeCategoryId
                          ? { categoryId: activeCategoryId }
                          : {},
                    )
                  }
                  spinning={isRefreshing}
                />
              )}
            </div>

            {!hideSearchBar && (
              <div className={styles.searchContainer}>
                <SearchBar
                  value={inputValue}
                  onChange={handleInputChange}
                  placeholder={searchPlaceholder ?? t('search.placeholder')}
                  ariaLabel={searchPlaceholder ?? t('search.ariaLabel')}
                  clearAriaLabel={t('search.clearAriaLabel')}
                  submitAriaLabel={t('search.submitAriaLabel')}
                  onSearch={isMarkersPage ? noop : undefined}
                />
              </div>
            )}

            <div className={styles.rightGroup}>
              {!hideSearchBar && (
                <IconButton
                  icon="search"
                  label={t('header.searchButton')}
                  className={styles.mobileSearchIcon}
                  onClick={() => setMobileSearchOpen(true)}
                />
              )}
              {!isSettingsPage && (
                <IconButton
                  icon="settings"
                  label={t('header.settingsButton')}
                  onClick={() => {
                    if (playerState === PLAYER_STATE.FULLSCREEN) minimize()
                    navigate('/settings/channels')
                  }}
                />
              )}
            </div>
          </>
        )}
      </header>

      {error && (
        <button role="alert" className={styles.errorToast} onClick={clearError}>
          {error}
        </button>
      )}
    </>
  )
}
