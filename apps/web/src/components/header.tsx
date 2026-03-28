import { type FormEvent, useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useRefresh } from '@/hooks/use-refresh'
import styles from './header.module.css'

interface HeaderProps {
  onMenuToggle: () => void
}

export function Header({ onMenuToggle }: HeaderProps) {
  const { t } = useTranslation()
  const [searchQuery, setSearchQuery] = useState('')
  const { trigger, isRefreshing, progress, error, clearError } = useRefresh()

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
          <button className={styles.iconButton} title="Menu" onClick={onMenuToggle}>
            <img src="/icons/menu.png" alt="Menu" />
          </button>

          <a
            className={styles.logo}
            href="https://www.youtube.com"
            target="_blank"
            rel="noopener noreferrer"
          >
            <img src="/icons/YouTube-logo.png" alt="YouTube" />
          </a>

          <button
            className={styles.iconButton}
            title={t('header.refreshButton')}
            onClick={trigger}
            disabled={isRefreshing}
          >
            <img
              src="/icons/refresh.png"
              alt={t('header.refreshButton')}
              className={isRefreshing ? styles.spinning : ''}
            />
          </button>
        </div>

        <form className={styles.searchContainer} role="search" onSubmit={handleSearch}>
          <input
            className={styles.searchInput}
            type="text"
            placeholder={t('header.searchPlaceholder')}
            aria-label={t('header.searchAriaLabel')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <button
            className={styles.searchButton}
            type="submit"
            aria-label={t('header.searchSubmitAriaLabel')}
          >
            <img src="/icons/search.png" alt="" />
          </button>
        </form>

        <div className={styles.rightGroup}>
          <button className={styles.iconButton} title={t('header.settingsButton')}>
            <img src="/icons/settings.png" alt={t('header.settingsButton')} />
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
