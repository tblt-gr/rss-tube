import { type FormEvent, useCallback, useEffect, useState } from 'react'
import { AddChannelDialog } from '@/features/feed/AddChannelDialog'
import { useRefresh } from '@/hooks/use-refresh'
import styles from './header.module.css'

export function Header() {
  const [showAddChannel, setShowAddChannel] = useState(false)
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
          <button className={styles.iconButton} title="Menu">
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
            title="Rafraîchir"
            onClick={trigger}
            disabled={isRefreshing}
          >
            <img
              src="/icons/refresh.png"
              alt="Rafraîchir"
              className={isRefreshing ? styles.spinning : ''}
            />
          </button>
        </div>

        <form className={styles.searchContainer} role="search" onSubmit={handleSearch}>
          <input
            className={styles.searchInput}
            type="text"
            placeholder="Rechercher"
            aria-label="Rechercher sur YouTube"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <button className={styles.searchButton} type="submit" aria-label="Lancer la recherche">
            <img src="/icons/search.png" alt="" />
          </button>
        </form>

        <div className={styles.rightGroup}>
          <button
            className={styles.iconButton}
            title="Ajouter une chaîne"
            onClick={() => setShowAddChannel(true)}
          >
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2Z" />
            </svg>
          </button>
          <button className={styles.iconButton} title="Paramètres">
            <img src="/icons/settings.png" alt="Paramètres" />
          </button>
        </div>
      </header>

      {showAddChannel && <AddChannelDialog onClose={() => setShowAddChannel(false)} />}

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
