import {
  type KeyboardEvent,
  type MouseEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import type { HistoryItem } from '@shared/schemas/watch-session.schema'
import { useHistory, useRemoveFromHistory } from '@/api/history'
import { usePlayerStore } from '@/stores/player-store'
import { useToastStore } from '@/stores/toast-store'
import { useSearchStore } from '@/stores/search-store'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { useDebounce } from '@/hooks/use-debounce'
import { useInfiniteScroll } from '@/hooks/use-infinite-scroll'
import { useSetSearchPlaceholder } from '@/hooks/use-search-placeholder'
import { SubscribeConfirmDialog } from '@/components/ui/subscribe-confirm-dialog/SubscribeConfirmDialog'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { createVideoContextMenuItems } from '@/components/ui/context-menu/video-context-menu'
import { Icon } from '@/components/ui/icon/Icon'
import { NowPlayingOverlay } from '@/features/player/now-playing-overlay/NowPlayingOverlay'
import { IconButton } from '@/components/ui/icon-button/IconButton.js'
import { usePlaylistSelectorDialog } from '@/hooks/use-playlist-selector-dialog'
import { VideoTextContent } from '@/components/ui/video-text-content/VideoTextContent.js'
import { VideoThumbnail } from '@/components/ui/video-thumbnail/VideoThumbnail.js'
import { isVideoSurfaceExempt } from '@/lib/is-video-surface-exempt.js'
import { PlaylistViewSkeleton } from '@/components/skeleton/playlist/PlaylistViewSkeleton.js'
import { ClearHistoryDialog } from './ClearHistoryDialog'
import styles from './HistoryPage.module.css'

type Period = 'today' | 'week' | 'month' | 'all'

interface HistoryPageProps {
  sidebarOpen?: boolean
}

function getDayGroup(date: Date, now: Date): 'today' | 'yesterday' | 'thisWeek' | 'older' {
  const startOfToday = new Date(now)
  startOfToday.setHours(0, 0, 0, 0)

  const startOfYesterday = new Date(startOfToday)
  startOfYesterday.setDate(startOfYesterday.getDate() - 1)

  const startOfWeek = new Date(startOfToday)
  startOfWeek.setDate(startOfWeek.getDate() - 7)

  if (date >= startOfToday) return 'today'
  if (date >= startOfYesterday) return 'yesterday'
  if (date >= startOfWeek) return 'thisWeek'
  return 'older'
}

type DayGroup = 'today' | 'yesterday' | 'thisWeek' | 'older'

const DAY_GROUP_ORDER: DayGroup[] = ['today', 'yesterday', 'thisWeek', 'older']

export function HistoryPage({ sidebarOpen = true }: HistoryPageProps) {
  const { t } = useTranslation()
  useSetSearchPlaceholder(t('historyPage.searchPlaceholder'))
  const searchQuery = useSearchStore((s) => s.searchQuery)
  const debouncedSearch = useDebounce(searchQuery, 300)
  const [period, setPeriod] = useState<Period>('all')
  const [showClearDialog, setShowClearDialog] = useState(false)

  const {
    items = [],
    isLoading,
    error,
    fetchNextPage,
    hasNextPage = false,
    isFetchingNextPage = false,
  } = useHistory({
    q: debouncedSearch.trim() || undefined,
    period: period === 'all' ? undefined : period,
  })

  const sentinelRef = useInfiniteScroll(fetchNextPage, hasNextPage, isFetchingNextPage)
  const play = usePlayerStore((s) => s.play)
  const addToQueue = usePlayerStore((s) => s.addToQueue)
  const currentVideoId = usePlayerStore((s) => s.currentVideo?.id)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const push = useToastStore((s) => s.push)
  const { navigateToChannel, pendingChannel, clearPendingChannel } =
    useChannelNavigateWithSubscribeCheck()
  const { mutate: removeFromHistory } = useRemoveFromHistory()
  const resetSearch = useSearchStore((s) => s.reset)
  const menu = useContextMenuState<HistoryItem>()
  const { openPlaylistSelector, playlistSelectorDialog } = usePlaylistSelectorDialog()

  useEffect(() => {
    return () => resetSearch()
  }, [resetSearch])

  const handleItemClick = useCallback(
    (item: HistoryItem) => {
      play(item.video)
    },
    [play],
  )

  const handleContextMenu = useCallback(
    (item: HistoryItem, anchor: HTMLElement) => {
      menu.open(anchor, item)
    },
    [menu],
  )

  const handleSurfaceClick = useCallback(
    (event: MouseEvent<HTMLElement>, item: HistoryItem) => {
      if (isVideoSurfaceExempt(event.target)) return
      handleItemClick(item)
    },
    [handleItemClick],
  )

  const handleSurfaceKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>, item: HistoryItem) => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      if (isVideoSurfaceExempt(event.target)) return
      event.preventDefault()
      handleItemClick(item)
    },
    [handleItemClick],
  )

  const menuItems = useMemo<ContextMenuEntry[]>(() => {
    const item = menu.data
    if (!item) return []

    return [
      ...createVideoContextMenuItems(item.video, t, [
        {
          type: 'addToQueue',
          label: t('historyPage.contextMenu.addToQueue'),
          onSelect: (video) => {
            addToQueue(video)
            push(t('toast.addedToQueue'))
          },
        },
        {
          type: 'saveToPlaylist',
          label: t('historyPage.contextMenu.saveToPlaylist'),
          onSelect: openPlaylistSelector,
        },
      ]),
      { separator: true as const },
      {
        icon: <Icon name="delete" aria-hidden />,
        label: t('historyPage.contextMenu.removeFromHistory'),
        tone: 'danger' as const,
        onClick: () => {
          removeFromHistory(item.lastSessionId, {
            onSuccess: () => push(t('toast.historyEntryRemoved')),
            onError: () => push(t('common.error'), 'error'),
          })
        },
      },
    ]
  }, [menu.data, addToQueue, removeFromHistory, push, t, openPlaylistSelector])

  const now = useMemo(() => new Date(), [])

  const groupedItems = useMemo(() => {
    const groups: Partial<Record<DayGroup, HistoryItem[]>> = {}
    for (const item of items) {
      const group = getDayGroup(new Date(item.lastWatchedAt), now)
      if (!groups[group]) groups[group] = []
      groups[group]!.push(item)
    }
    return groups
  }, [items, now])

  const periods: { value: Period; label: string }[] = [
    { value: 'today', label: t('historyPage.periodToday') },
    { value: 'week', label: t('historyPage.periodWeek') },
    { value: 'month', label: t('historyPage.periodMonth') },
    { value: 'all', label: t('historyPage.periodAll') },
  ]

  const dayGroupLabels: Record<DayGroup, string> = {
    today: t('historyPage.dayToday'),
    yesterday: t('historyPage.dayYesterday'),
    thisWeek: t('historyPage.dayThisWeek'),
    older: t('historyPage.dayOlder'),
  }

  return (
    <div className={sidebarOpen ? styles.container : styles.containerNoMenu}>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>{t('historyPage.title')}</h1>
        {items.length > 0 && (
          <button
            type="button"
            className={styles.clearButton}
            onClick={() => setShowClearDialog(true)}
          >
            {t('historyPage.clearAll')}
          </button>
        )}
      </div>

      <div className={styles.periodFilters} role="group" aria-label={t('historyPage.title')}>
        {periods.map((p) => (
          <button
            key={p.value}
            type="button"
            className={`${styles.periodChip}${period === p.value ? ` ${styles.periodChipActive}` : ''}`}
            onClick={() => setPeriod(p.value)}
            aria-pressed={period === p.value}
          >
            {p.label}
          </button>
        ))}
      </div>

      {items.length === 0 &&
        (isLoading || error ? (
          <PlaylistViewSkeleton withSidePanel={false} />
        ) : (
          <div className={styles.emptyState}>
            <Icon name="history" aria-hidden />
            <span>
              {debouncedSearch.trim() ? t('historyPage.noResults') : t('historyPage.emptyState')}
            </span>
          </div>
        ))}

      {items.length > 0 && (
        <>
          {DAY_GROUP_ORDER.map((group) => {
            const groupItems = groupedItems[group]
            if (!groupItems?.length) return null
            return (
              <section key={group} className={styles.dayGroup}>
                <h2 className={styles.dayLabel}>{dayGroupLabels[group]}</h2>
                <ul className={styles.videoList} aria-label={dayGroupLabels[group]}>
                  {groupItems.map((item) => (
                    <li
                      key={item.lastSessionId}
                      className={styles.videoItem}
                      role="button"
                      tabIndex={0}
                      aria-label={t('historyPage.playVideoAriaLabel', { title: item.video.title })}
                      onClick={(event) => handleSurfaceClick(event, item)}
                      onKeyDown={(event) => handleSurfaceKeyDown(event, item)}
                    >
                      <div className={styles.videoSurface}>
                        <VideoThumbnail
                          thumbnailUrl={item.video.thumbnailUrl}
                          title={item.video.title}
                          onClick={() => handleItemClick(item)}
                          buttonLabel={t('historyPage.playVideoAriaLabel', {
                            title: item.video.title,
                          })}
                          overlay={
                            currentVideoId === item.video.id ? (
                              <NowPlayingOverlay isPlaying={isPlaying} />
                            ) : null
                          }
                          duration={item.video.duration}
                          savedPosition={item.video.savedPosition}
                          alt={item.video.title}
                        />
                        <div className={styles.videoInfo}>
                          {item.watchCount > 1 && (
                            <span className={styles.viewCount}>
                              {t('historyPage.watchCount_other', { count: item.watchCount })}
                            </span>
                          )}
                          <VideoTextContent
                            video={item.video}
                            onPlay={() => handleItemClick(item)}
                            onNavigateToChannel={navigateToChannel}
                            className={styles.textContent}
                            stopPropagation
                          />
                        </div>
                      </div>

                      <IconButton
                        className={styles.menuButton}
                        label={t('historyPage.videoOptionsAriaLabel', {
                          title: item.video.title,
                        })}
                        onClick={(e) => {
                          e.stopPropagation()
                          handleContextMenu(item, e.currentTarget)
                        }}
                        icon="more-vert"
                      />
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
          <div ref={sentinelRef} className={styles.sentinel} aria-hidden="true" />
          {isFetchingNextPage && (
            <p className={styles.loadingMore} aria-live="polite">
              {t('common.loading')}
            </p>
          )}
        </>
      )}

      {menu.anchor && (
        <ContextMenu
          anchor={menu.anchor}
          items={menuItems}
          placement="bottom-end"
          onClose={menu.close}
        />
      )}

      {playlistSelectorDialog}

      {pendingChannel && (
        <SubscribeConfirmDialog
          channelName={pendingChannel.name}
          channelYoutubeId={pendingChannel.youtubeId}
          onClose={clearPendingChannel}
        />
      )}

      {showClearDialog && <ClearHistoryDialog onClose={() => setShowClearDialog(false)} />}
    </div>
  )
}
