import { type FormEvent, useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { useRefresh } from '@/hooks/use-refresh'
import { usePlayerStore, PLAYER_STATE } from '@/stores/player-store'
import { Icon } from '../../ui/icon/Icon'
import styles from './Header.module.css'

interface HeaderProps {
  onMenuToggle: () => void
  isMobile?: boolean
}

export function Header({ onMenuToggle, isMobile }: HeaderProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchQuery, setSearchQuery] = useState('')
  const { trigger, isRefreshing, progress, error, clearError } = useRefresh()
  const playerState = usePlayerStore((s) => s.playerState)
  const minimize = usePlayerStore((s) => s.minimize)
  useEffect(() => {
    if (!error) return
    const timer = setTimeout(clearError, 5000)
    return () => clearTimeout(timer)
  }, [error, clearError])

  const progressPercent =
    progress.total > 0 ? (progress.current / progress.total) * 100 : 0

  const handleSearch = useCallback(
    (e: FormEvent) => {
      e.preventDefault()
      const query = searchQuery.trim()
      if (!query) return
      window.open(
        `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
        '_blank',
        'noopener,noreferrer',
      )
      setSearchQuery('')
    },
    [searchQuery],
  )

  return (
    <>
      <div
        className={`${styles.progressBar}${isRefreshing ? ` ${styles.visible}` : ''}`}
        style={{ width: `${progressPercent}%` }}
      />
      <header className={styles.header}>
        <div className={styles.leftGroup}>
          <button className={styles.iconButton} aria-label={t('header.menuButton')} onClick={onMenuToggle}>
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
            onClick={trigger}
            disabled={isRefreshing}
          >
            <Icon name="refresh" spinning={isRefreshing} aria-hidden />
          </button>
        </div>

        <form
          className={styles.searchContainer}
          role="search"
          onSubmit={handleSearch}
          aria-hidden={isMobile ? 'true' : undefined}
        >
          <input
            className={styles.searchInput}
            type="text"
            placeholder={t('header.searchPlaceholder')}
            aria-label={t('header.searchAriaLabel')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            tabIndex={isMobile ? -1 : undefined}
          />
          <button
            className={styles.searchButton}
            type="submit"
            aria-label={t('header.searchSubmitAriaLabel')}
            tabIndex={isMobile ? -1 : undefined}
          >
            <Icon name="search" aria-hidden />
          </button>
        </form>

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
        <div
          role="alert"
          className={styles.errorToast}
          onClick={clearError}
          onKeyDown={(e) => e.key === 'Enter' && clearError()}
          tabIndex={0}
        >
          {error}
        </div>
      )}
    </>
  )
}
