import { useEffect, useRef, useState } from 'react'
import type { Channel } from '@shared/schemas/channel.schema'
import { useChannels } from '@/api/channels'
import styles from './sidebar.module.css'

const INITIAL_VISIBLE_CHANNELS = 6
const INITIAL_VISIBLE_PLAYLISTS = 2

interface SidebarProps {
  isOpen: boolean
  onClose: () => void
  onAddChannel: () => void
}

export function Sidebar({ isOpen, onClose, onAddChannel }: SidebarProps) {
  const sidebarRef = useRef<HTMLElement>(null)
  const { data: channels = [] } = useChannels()

  const [showAllChannels, setShowAllChannels] = useState(false)
  const [showAllPlaylists, setShowAllPlaylists] = useState(false)

  const playlists: { id: number; name: string }[] = []

  const visibleChannels = showAllChannels
    ? channels
    : channels.slice(0, INITIAL_VISIBLE_CHANNELS)

  const visiblePlaylists = showAllPlaylists
    ? playlists
    : playlists.slice(0, INITIAL_VISIBLE_PLAYLISTS)

  const hasMoreChannels = channels.length > INITIAL_VISIBLE_CHANNELS
  const hasMorePlaylists = playlists.length > INITIAL_VISIBLE_PLAYLISTS

  useEffect(() => {
    if (!isOpen) return
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  function getInitial(name: string) {
    return name.charAt(0).toUpperCase()
  }

  return (
    <>
      <div
        className={`${styles.overlay}${isOpen ? ` ${styles.overlayVisible}` : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <nav
        ref={sidebarRef}
        className={`${styles.sidebar}${isOpen ? ` ${styles.open}` : ''}`}
        aria-label="Menu latéral"
        aria-hidden={!isOpen}
      >
        <div className={styles.section}>
          <div className={styles.sectionTitle}>Bibliothèque</div>
          {visiblePlaylists.map((playlist) => (
            <button key={playlist.id} className={styles.channelItem}>
              <span className={styles.channelAvatar}>
                <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16">
                  <path d="M4 6h16v2H4V6Zm0 4h16v2H4v-2Zm0 4h10v2H4v-2Z" />
                </svg>
              </span>
              <span className={styles.channelName}>{playlist.name}</span>
            </button>
          ))}
          {hasMorePlaylists && (
            <button
              className={styles.toggleButton}
              onClick={() => setShowAllPlaylists((prev) => !prev)}
            >
              <span className={styles.toggleIcon}>
                <svg viewBox="0 0 24 24" fill="currentColor">
                  {showAllPlaylists ? (
                    <path d="M12 8l-6 6 1.41 1.41L12 10.83l4.59 4.58L18 14z" />
                  ) : (
                    <path d="M16.59 8.59L12 13.17 7.41 8.59 6 10l6 6 6-6z" />
                  )}
                </svg>
              </span>
              {showAllPlaylists
                ? 'Afficher moins'
                : `Afficher ${playlists.length - INITIAL_VISIBLE_PLAYLISTS} de plus`}
            </button>
          )}
          <button className={styles.addButton} onClick={() => {}}>
            <span className={styles.addIcon}>
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2Z" />
              </svg>
            </span>
            Ajouter une playlist
          </button>
        </div>

        <div className={styles.section}>
          <div className={styles.sectionTitle}>Abonnements</div>
          {visibleChannels.map((channel: Channel) => (
            <button key={channel.id} className={styles.channelItem}>
              <span className={styles.channelAvatar}>{getInitial(channel.name)}</span>
              <span className={styles.channelName}>{channel.name}</span>
            </button>
          ))}
          {hasMoreChannels && (
            <button
              className={styles.toggleButton}
              onClick={() => setShowAllChannels((prev) => !prev)}
            >
              <span className={styles.toggleIcon}>
                <svg viewBox="0 0 24 24" fill="currentColor">
                  {showAllChannels ? (
                    <path d="M12 8l-6 6 1.41 1.41L12 10.83l4.59 4.58L18 14z" />
                  ) : (
                    <path d="M16.59 8.59L12 13.17 7.41 8.59 6 10l6 6 6-6z" />
                  )}
                </svg>
              </span>
              {showAllChannels
                ? 'Afficher moins'
                : `Afficher ${channels.length - INITIAL_VISIBLE_CHANNELS} de plus`}
            </button>
          )}
          <button className={styles.addButton} onClick={onAddChannel}>
            <span className={styles.addIcon}>
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2Z" />
              </svg>
            </span>
            Ajouter une chaîne
          </button>
        </div>
      </nav>
    </>
  )
}
