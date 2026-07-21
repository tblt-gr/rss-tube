import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Channel } from '@shared/schemas/channel.schema'
import type { Category } from '@shared/schemas/category.schema'
import { generateSlug } from '@shared/slug'
import { useChannels } from '@/api/channels'
import { usePlaylists, usePrefetchPlaylist } from '@/api/playlists'
import { useCategories } from '@/api/categories'
import { useToastStore } from '@/stores/toast-store'
import { PLAYER_STATE, usePlayerStore } from '@/stores/player-store'
import { SidebarSkeleton } from '@/components/skeleton/sidebar/SidebarSkeleton'
import { Icon, type IconName } from '@/components/ui/icon/Icon'
import type { PlaylistType } from '@shared/schemas/playlist.schema'
import { getPlaylistDisplayName } from '@/lib/playlist-display-name'
import { compareTextInsensitive } from '@/lib/text-sort'
import { usePressRing } from '@/hooks/use-press-ring'
import { ChannelAvatar } from '@/components/ui/channel-avatar/ChannelAvatar'
import styles from './Sidebar.module.css'

const PLAYLIST_ICON_MAP: Record<PlaylistType, IconName> = {
  WATCH_LATER: 'watch-later',
  LIKES: 'like',
  DEFAULT: 'playlist',
}

const PLAYLIST_TYPE_ORDER: Record<PlaylistType, number> = {
  WATCH_LATER: 0,
  LIKES: 1,
  DEFAULT: 2,
}

const INITIAL_VISIBLE_CHANNELS = 6
const INITIAL_VISIBLE_PLAYLISTS = 2
const LIST_ITEM_HEIGHT = 40

interface CollapsibleSidebarSectionProps {
  isLoading: boolean
  hasError: boolean
  hasMore: boolean
  initialVisible: number
  showAll: boolean
  onToggleShowAll: () => void
  children: React.ReactNode
}

function CollapsibleSidebarSection({
  isLoading,
  hasError,
  hasMore,
  initialVisible,
  showAll,
  onToggleShowAll,
  children,
}: CollapsibleSidebarSectionProps) {
  const { t } = useTranslation()
  return (
    <>
      <div
        className={!showAll ? styles.collapsibleClosed : undefined}
        style={!showAll ? { maxHeight: initialVisible * LIST_ITEM_HEIGHT } : undefined}
      >
        {(isLoading || hasError) && <SidebarSkeleton count={initialVisible} />}
        {!hasError && children}
      </div>
      {hasMore && (
        <button
          type="button"
          className={styles.listItem}
          onClick={onToggleShowAll}
          aria-expanded={showAll}
        >
          <span className={styles.iconLeft}>
            <Icon name={showAll ? 'chevron-up' : 'chevron-down'} aria-hidden />
          </span>
          <span className={styles.itemName}>
            {showAll ? t('common.showLess') : t('common.showMore')}
          </span>
        </button>
      )}
    </>
  )
}

interface SidebarProps {
  isOpen: boolean
  isOverlay?: boolean
  activeCategoryId: number | null
  onAddChannel: () => void
  onAddPlaylist: () => void
  onClose?: () => void
}

export function Sidebar({
  isOpen,
  isOverlay = false,
  activeCategoryId,
  onAddChannel,
  onAddPlaylist,
  onClose,
}: SidebarProps) {
  const { t } = useTranslation()
  const { data: channels = [], isLoading: isLoadingChannels, error: channelsError } = useChannels()
  const {
    data: playlists = [],
    isLoading: isLoadingPlaylists,
    error: playlistsError,
  } = usePlaylists()
  const prefetchPlaylist = usePrefetchPlaylist()
  const { data: categories = [] } = useCategories()
  const push = useToastStore((s) => s.push)
  const navigate = useNavigate()
  const location = useLocation()
  const playerState = usePlayerStore((s) => s.playerState)
  const minimize = usePlayerStore((s) => s.minimize)
  const triggerPressRing = usePressRing()

  const mutedCategoryIds = useMemo(
    () => new Set(categories.filter((c: Category) => c.muted).map((c: Category) => c.id)),
    [categories],
  )

  const navigateMiniPlayer = useCallback(
    (path: string) => {
      if (playerState === PLAYER_STATE.FULLSCREEN) minimize()
      navigate(path)
      if (isOverlay) onClose?.()
    },
    [playerState, minimize, navigate, isOverlay, onClose],
  )

  const filterFeedByChannel = useCallback(
    (channelId: number) => {
      const activeCategory =
        activeCategoryId != null
          ? categories.find((c: Category) => c.id === activeCategoryId)
          : null
      const base = activeCategory
        ? `/subscriptions/${generateSlug(activeCategory.name)}`
        : '/subscriptions'
      navigateMiniPlayer(`${base}?channel=${channelId}`)
    },
    [activeCategoryId, categories, navigateMiniPlayer],
  )

  useEffect(() => {
    if (!isOverlay || !onClose) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOverlay, onClose])

  useEffect(() => {
    if (!channelsError) return
    push(t('sidebar.channelsLoadError'), 'error')
  }, [channelsError, push, t])

  useEffect(() => {
    if (!playlistsError) return
    push(t('sidebar.playlistsLoadError'), 'error')
  }, [playlistsError, push, t])

  const [showAllChannels, setShowAllChannels] = useState(false)

  useEffect(() => {
    setShowAllChannels(false)
  }, [activeCategoryId])
  const [showAllPlaylists, setShowAllPlaylists] = useState(false)

  const filteredChannels =
    activeCategoryId !== null
      ? channels.filter((c: Channel) => c.categoryIds.includes(activeCategoryId))
      : channels

  const visibleChannels = showAllChannels
    ? filteredChannels
    : filteredChannels.slice(0, INITIAL_VISIBLE_CHANNELS)

  const sortedPlaylists = useMemo(
    () =>
      [...playlists].sort((a, b) => {
        const orderDiff = PLAYLIST_TYPE_ORDER[a.type] - PLAYLIST_TYPE_ORDER[b.type]
        if (orderDiff !== 0) return orderDiff
        return compareTextInsensitive(getPlaylistDisplayName(a, t), getPlaylistDisplayName(b, t))
      }),
    [playlists, t],
  )

  const visiblePlaylists = showAllPlaylists
    ? sortedPlaylists
    : sortedPlaylists.slice(0, INITIAL_VISIBLE_PLAYLISTS)

  const isHome = location.pathname === '/'
  const isSubscriptions = location.pathname === '/subscriptions'
  const isMarkers = location.pathname === '/markers'
  const isHistory = location.pathname === '/history'
  const isStats = location.pathname === '/statistics'
  const isPlaylists = location.pathname === '/playlists'

  return (
    <nav
      className={`${styles.sidebar}${!isOpen ? ` ${styles.hidden}` : ''}${isOverlay ? ` ${styles.overlay}` : ''}`}
      aria-label={t('sidebar.navAriaLabel')}
      onClick={triggerPressRing}
    >
      <div className={styles.section}>
        <button
          type="button"
          className={`${styles.listItem}${isHome ? ` ${styles.listItemActive}` : ''}`}
          title={t('sidebar.homeLink')}
          onClick={() => navigateMiniPlayer('/')}
        >
          <span className={styles.iconLeft}>
            <Icon name="home" aria-hidden />
          </span>
          <span className={styles.itemName}>{t('sidebar.homeLink')}</span>
        </button>
      </div>

      <div className={styles.separator} />

      <div className={styles.section}>
        <button
          type="button"
          className={`${styles.listItem}${isSubscriptions ? ` ${styles.listItemActive}` : ''}`}
          title={t('sidebar.subscriptionsLink')}
          onClick={() => navigateMiniPlayer('/subscriptions')}
        >
          <span className={styles.iconLeft}>
            <Icon name="subscriptions" aria-hidden />
          </span>
          <span className={styles.itemName}>{t('sidebar.subscriptionsLink')}</span>
        </button>

        <CollapsibleSidebarSection
          isLoading={isLoadingChannels}
          hasError={!!channelsError}
          hasMore={filteredChannels.length > INITIAL_VISIBLE_CHANNELS}
          initialVisible={INITIAL_VISIBLE_CHANNELS}
          showAll={showAllChannels}
          onToggleShowAll={() => setShowAllChannels((prev) => !prev)}
        >
          {visibleChannels.map((channel: Channel) => {
            const isMuted =
              channel.muted || channel.categoryIds.some((cid) => mutedCategoryIds.has(cid))
            const isActive =
              channel.youtubeChannelId != null &&
              location.pathname === `/channel/${channel.youtubeChannelId}`
            return (
              <button
                key={channel.id}
                type="button"
                title={`${channel.name}\n${t('sidebar.channelFilterHint')}`}
                className={`${styles.listItem}${isActive ? ` ${styles.listItemActive}` : ''}${isMuted ? ` ${styles.muted}` : ''}`}
                onClick={(e) => {
                  if (e.ctrlKey || e.metaKey) {
                    e.preventDefault()
                    filterFeedByChannel(channel.id)
                    return
                  }
                  if (channel.youtubeChannelId != null)
                    navigateMiniPlayer(`/channel/${channel.youtubeChannelId}`)
                }}
              >
                <ChannelAvatar
                  name={channel.name}
                  avatarUrl={channel.avatarUrl}
                  className={styles.channelAvatar}
                />
                <span className={styles.itemName}>{channel.name}</span>
              </button>
            )
          })}
        </CollapsibleSidebarSection>

        <button
          type="button"
          className={styles.listItem}
          title={t('sidebar.addChannel')}
          onClick={() => {
            onAddChannel()
            if (isOverlay) onClose?.()
          }}
        >
          <span className={`${styles.iconLeft} ${styles.iconLeftSecondary}`}>
            <Icon name="add-circle" aria-hidden />
          </span>
          <span className={`${styles.itemName} ${styles.secondaryText}`}>
            {t('sidebar.addChannel')}
          </span>
        </button>
      </div>

      <div className={styles.separator} />

      <div className={styles.section}>
        <button
          type="button"
          className={`${styles.listItem}${isHistory ? ` ${styles.listItemActive}` : ''}`}
          title={t('sidebar.historyLink')}
          onClick={() => navigateMiniPlayer('/history')}
        >
          <span className={styles.iconLeft}>
            <Icon name="history" aria-hidden />
          </span>
          <span className={styles.itemName}>{t('sidebar.historyLink')}</span>
        </button>

        <button
          type="button"
          className={`${styles.listItem}${isStats ? ` ${styles.listItemActive}` : ''}`}
          title={t('sidebar.stats')}
          onClick={() => navigateMiniPlayer('/statistics')}
        >
          <span className={styles.iconLeft}>
            <Icon name="bar-chart" aria-hidden />
          </span>
          <span className={styles.itemName}>{t('sidebar.stats')}</span>
        </button>

        <button
          type="button"
          className={`${styles.listItem}${isMarkers ? ` ${styles.listItemActive}` : ''}`}
          title={t('sidebar.markersLink')}
          onClick={() => navigateMiniPlayer('/markers')}
        >
          <span className={styles.iconLeft}>
            <Icon name="marker" aria-hidden />
          </span>
          <span className={styles.itemName}>{t('sidebar.markersLink')}</span>
        </button>
      </div>

      <div className={styles.separator} />

      <div className={styles.section}>
        <button
          type="button"
          className={`${styles.listItem}${isPlaylists ? ` ${styles.listItemActive}` : ''}`}
          title={t('sidebar.playlistsLink')}
          onClick={() => navigateMiniPlayer('/playlists')}
        >
          <span className={styles.iconLeft}>
            <Icon name="playlist" aria-hidden />
          </span>
          <span className={styles.itemName}>{t('sidebar.playlistsLink')}</span>
        </button>

        <CollapsibleSidebarSection
          isLoading={isLoadingPlaylists}
          hasError={!!playlistsError}
          hasMore={sortedPlaylists.length > INITIAL_VISIBLE_PLAYLISTS}
          initialVisible={INITIAL_VISIBLE_PLAYLISTS}
          showAll={showAllPlaylists}
          onToggleShowAll={() => setShowAllPlaylists((prev) => !prev)}
        >
          {visiblePlaylists.map((playlist) => {
            const isActive = location.pathname === `/playlists/${playlist.slug}`
            const playlistName = getPlaylistDisplayName(playlist, t)
            return (
              <button
                key={playlist.slug}
                type="button"
                title={playlistName}
                className={`${styles.listItem}${isActive ? ` ${styles.listItemActive}` : ''}`}
                onFocus={() => void prefetchPlaylist(playlist.slug)}
                onPointerEnter={() => void prefetchPlaylist(playlist.slug)}
                onClick={() => navigateMiniPlayer(`/playlists/${playlist.slug}`)}
              >
                <span className={styles.iconLeft}>
                  <Icon name={PLAYLIST_ICON_MAP[playlist.type]} aria-hidden />
                </span>
                <span className={styles.itemName}>{playlistName}</span>
              </button>
            )
          })}
        </CollapsibleSidebarSection>
        <button
          type="button"
          className={styles.listItem}
          title={t('sidebar.addPlaylist')}
          onClick={() => {
            onAddPlaylist()
            if (isOverlay) onClose?.()
          }}
        >
          <span className={`${styles.iconLeft} ${styles.iconLeftSecondary}`}>
            <Icon name="add-circle" aria-hidden />
          </span>
          <span className={`${styles.itemName} ${styles.secondaryText}`}>
            {t('sidebar.addPlaylist')}
          </span>
        </button>
      </div>

      <div className={styles.separator} />
    </nav>
  )
}
