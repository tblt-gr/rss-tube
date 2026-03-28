import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Channel } from '@shared/schemas/channel.schema'
import { useChannels } from '@/api/channels'
import { usePlaylists } from '@/api/playlists'
import styles from './sidebar.module.css'

const INITIAL_VISIBLE_CHANNELS = 6
const INITIAL_VISIBLE_PLAYLISTS = 2
const LIST_ITEM_HEIGHT = 40

interface SidebarProps {
  isOpen: boolean
  onAddChannel: () => void
  onAddPlaylist: () => void
}

export function Sidebar({ isOpen, onAddChannel, onAddPlaylist }: SidebarProps) {
  const { t } = useTranslation()
  const { data: channels = [] } = useChannels()
  const { data: playlists = [] } = usePlaylists()
  const navigate = useNavigate()
  const location = useLocation()

  const [showAllChannels, setShowAllChannels] = useState(false)
  const [showAllPlaylists, setShowAllPlaylists] = useState(false)

  const visibleChannels = showAllChannels
    ? channels
    : channels.slice(0, INITIAL_VISIBLE_CHANNELS)

  const visiblePlaylists = showAllPlaylists
    ? playlists
    : playlists.slice(0, INITIAL_VISIBLE_PLAYLISTS)

  const hasMoreChannels = channels.length > INITIAL_VISIBLE_CHANNELS
  const hasMorePlaylists = playlists.length > INITIAL_VISIBLE_PLAYLISTS

  const isHome = location.pathname === '/'

  function getInitial(name: string) {
    return name.charAt(0).toUpperCase()
  }

  return (
    <nav
      className={`${styles.sidebar}${!isOpen ? ` ${styles.hidden}` : ''}`}
      aria-label={t('sidebar.navAriaLabel')}
    >
      {/* Abonnements link */}
      <button
        className={`${styles.listItem}${isHome ? ` ${styles.listItemActive}` : ''}`}
        onClick={() => navigate('/')}
      >
        <span className={styles.iconLeft}>
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M10,18v-6l5,3L10,18z M17,3H7v1h10V3z M20,6H4v1h16V6z M22,9H2v12h20V9z" />
          </svg>
        </span>
        <span className={styles.itemName}>{t('sidebar.subscriptionsLink')}</span>
      </button>

      <div className={styles.separator} />

      {/* Bibliotheque */}
      <div className={styles.sectionTitle}>{t('sidebar.librarySectionTitle')}</div>
      <div
        className={!showAllPlaylists ? styles.collapsibleClosed : undefined}
        style={
          !showAllPlaylists
            ? { maxHeight: INITIAL_VISIBLE_PLAYLISTS * LIST_ITEM_HEIGHT }
            : undefined
        }
      >
        {visiblePlaylists.map((playlist) => {
          const isActive = location.pathname === `/playlists/${playlist.id}`
          return (
            <button
              key={playlist.id}
              className={`${styles.listItem}${isActive ? ` ${styles.listItemActive}` : ''}`}
              onClick={() => navigate(`/playlists/${playlist.id}`)}
            >
              <span className={styles.iconLeft}>
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M4 6h16v2H4V6Zm0 4h16v2H4v-2Zm0 4h10v2H4v-2Z" />
                </svg>
              </span>
              <span className={styles.itemName}>{playlist.name}</span>
            </button>
          )
        })}
      </div>
      {hasMorePlaylists && (
        <button
          className={styles.listItem}
          onClick={() => setShowAllPlaylists((prev) => !prev)}
        >
          <span className={styles.iconLeft}>
            <svg viewBox="0 0 24 24">
              {showAllPlaylists ? (
                <path d="M12,8.3L5.6,14.6l0.7,0.7L12,9.7l5.6,5.6l0.7-0.7L12,8.3z" />
              ) : (
                <path d="M12,15.7L5.6,9.4l0.7-0.7l5.6,5.6l5.6-5.6l0.7,0.7L12,15.7z" />
              )}
            </svg>
          </span>
          <span className={styles.itemName}>
            {showAllPlaylists ? t('common.showLess') : t('common.showMore')}
          </span>
        </button>
      )}
      <button className={styles.listItem} onClick={onAddPlaylist}>
        <span className={`${styles.iconLeft} ${styles.iconLeftSecondary}`}>
          <svg viewBox="0 0 24 24">
            <path d="M17,13h-4v4h-2v-4H7v-2h4V7h2v4h4V13z M12,3c-4.96,0-9,4.04-9,9s4.04,9,9,9c4.96,0,9-4.04,9-9S16.96,3,12,3 M12,2 c5.52,0,10,4.48,10,10s-4.48,10-10,10C6.48,22,2,17.52,2,12S6.48,2,12,2L12,2z" />
          </svg>
        </span>
        <span className={`${styles.itemName} ${styles.secondaryText}`}>
          {t('sidebar.addPlaylist')}
        </span>
      </button>

      <div className={styles.separator} />

      {/* Abonnements (chaines) */}
      <div className={styles.sectionTitle}>{t('sidebar.subscriptionsSectionTitle')}</div>
      <div
        className={!showAllChannels ? styles.collapsibleClosed : undefined}
        style={
          !showAllChannels
            ? { maxHeight: INITIAL_VISIBLE_CHANNELS * LIST_ITEM_HEIGHT }
            : undefined
        }
      >
        {visibleChannels.map((channel: Channel) => (
          <button key={channel.id} className={styles.listItem}>
            <span className={styles.channelAvatar}>{getInitial(channel.name)}</span>
            <span className={styles.itemName}>{channel.name}</span>
          </button>
        ))}
      </div>
      {hasMoreChannels && (
        <button
          className={styles.listItem}
          onClick={() => setShowAllChannels((prev) => !prev)}
        >
          <span className={styles.iconLeft}>
            <svg viewBox="0 0 24 24">
              {showAllChannels ? (
                <path d="M12,8.3L5.6,14.6l0.7,0.7L12,9.7l5.6,5.6l0.7-0.7L12,8.3z" />
              ) : (
                <path d="M12,15.7L5.6,9.4l0.7-0.7l5.6,5.6l5.6-5.6l0.7,0.7L12,15.7z" />
              )}
            </svg>
          </span>
          <span className={styles.itemName}>
            {showAllChannels ? t('common.showLess') : t('common.showMore')}
          </span>
        </button>
      )}
      <button className={styles.listItem} onClick={onAddChannel}>
        <span className={`${styles.iconLeft} ${styles.iconLeftSecondary}`}>
          <svg viewBox="0 0 24 24">
            <path d="M17,13h-4v4h-2v-4H7v-2h4V7h2v4h4V13z M12,3c-4.96,0-9,4.04-9,9s4.04,9,9,9c4.96,0,9-4.04,9-9S16.96,3,12,3 M12,2 c5.52,0,10,4.48,10,10s-4.48,10-10,10C6.48,22,2,17.52,2,12S6.48,2,12,2L12,2z" />
          </svg>
        </span>
        <span className={`${styles.itemName} ${styles.secondaryText}`}>
          {t('sidebar.addChannel')}
        </span>
      </button>

      <div className={styles.separator} />
    </nav>
  )
}
