import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { HistoryItem } from '@shared/schemas/watch-session.schema'
import { useHistory, useRemoveFromHistory } from '@/api/history'
import { usePlayerStore } from '@/stores/player-store'
import { useToastStore } from '@/stores/toast-store'
import { useSearchStore } from '@/stores/search-store'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { useInfiniteScroll } from '@/hooks/use-infinite-scroll'
import { useMediaQuery } from '@/hooks/use-media-query'
import { BREAKPOINT_QUERY } from '@/lib/breakpoints'
import { useSetSearchPlaceholder } from '@/hooks/use-search-placeholder'
import { SubscribeConfirmDialog } from '@/features/player/subscribe-confirm-dialog/SubscribeConfirmDialog'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { createVideoContextMenuItems } from '@/components/ui/context-menu/video-context-menu'
import { Icon } from '@/components/ui/icon/Icon'
import { EmptyState } from '@/components/ui/empty-state/EmptyState'
import { NowPlayingOverlay } from '@/features/player/now-playing-overlay/NowPlayingOverlay'
import { Button } from '@/components/ui/button/Button'
import { IconButton } from '@/components/ui/icon-button/IconButton'
import { usePlaylistSelectorDialog } from '@/hooks/use-playlist-selector-dialog'
import { VideoTextContent } from '@/components/ui/video-text-content/VideoTextContent'
import { VideoThumbnail } from '@/components/ui/video-thumbnail/VideoThumbnail'
import { Chip } from '@/components/ui/chip/Chip'
import { PlaylistViewSkeleton } from '@/components/skeleton/playlist/PlaylistViewSkeleton'
import { ClearHistoryDialog } from '@/features/history/ClearHistoryDialog'
import { PageContainer } from '@/components/layout/page-container/PageContainer'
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
  const [period, setPeriod] = useState<Period>('all')
  const [showClearDialog, setShowClearDialog] = useState(false)
  const isMobile = useMediaQuery(BREAKPOINT_QUERY.sm)

  const {
    items = [],
    isLoading,
    error,
    fetchNextPage,
    hasNextPage = false,
    isFetchingNextPage = false,
  } = useHistory({
    q: searchQuery.trim() || undefined,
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

  const menuItems = useMemo<ContextMenuEntry[]>(() => {
    const item = menu.data
    if (!item) return []

    return [
      ...createVideoContextMenuItems(item.video, t, [
        {
          type: 'addToQueue',
          label: t('historyPage.contextMenu.addToQueue'),
          onSelect: (video) => {
            const added = addToQueue(video)
            push(
              t(added ? 'toast.addedToQueue' : 'toast.alreadyInQueue'),
              'success',
              video.thumbnailUrl ?? undefined,
              video.title,
            )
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
          removeFromHistory(item.video.id, {
            onSuccess: () =>
              push(
                t('toast.historyEntryRemoved'),
                'success',
                item.video.thumbnailUrl ?? undefined,
                item.video.title,
              ),
            onError: () => push(t('common.error'), 'error'),
          })
        },
      },
    ]
  }, [menu.data, addToQueue, removeFromHistory, push, t, openPlaylistSelector])

  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const scheduleRefresh = () => {
      const midnight = new Date()
      midnight.setHours(24, 0, 0, 0)
      const id = setTimeout(() => {
        setNow(new Date())
        scheduleRefresh()
      }, midnight.getTime() - Date.now())
      return id
    }
    const id = scheduleRefresh()
    return () => clearTimeout(id)
  }, [])

  const groupedItems = useMemo(() => {
    const groups: Partial<Record<DayGroup, HistoryItem[]>> = {}
    for (const item of items) {
      const group = getDayGroup(new Date(item.lastWatchedAt), now)
      if (!groups[group]) groups[group] = []
      groups[group]!.push(item)
    }
    return groups
  }, [items, now])

  const periods = useMemo<{ value: Period; label: string }[]>(
    () => [
      { value: 'all', label: t('historyPage.periodAll') },
      { value: 'today', label: t('historyPage.periodToday') },
      { value: 'week', label: t('historyPage.periodWeek') },
      { value: 'month', label: t('historyPage.periodMonth') },
    ],
    [t],
  )

  const dayGroupLabels = useMemo<Record<DayGroup, string>>(
    () => ({
      today: t('historyPage.dayToday'),
      yesterday: t('historyPage.dayYesterday'),
      thisWeek: t('historyPage.dayThisWeek'),
      older: t('historyPage.dayOlder'),
    }),
    [t],
  )

  return (
    <PageContainer sidebarOpen={sidebarOpen} variant="fill" mobileFlushTop>
      <div className={styles.pageHeader}>
        <h1 className={styles.title}>{t('historyPage.title')}</h1>
        {items.length > 0 &&
          (isMobile ? (
            <IconButton
              icon="delete"
              label={t('historyPage.clearAll')}
              onClick={() => setShowClearDialog(true)}
            />
          ) : (
            <Button icon="delete" onClick={() => setShowClearDialog(true)}>
              {t('historyPage.clearAll')}
            </Button>
          ))}
      </div>

      <div className={styles.periodFilters} role="group" aria-label={t('historyPage.title')}>
        {periods.map((p) => (
          <Chip key={p.value} active={period === p.value} onClick={() => setPeriod(p.value)}>
            {p.label}
          </Chip>
        ))}
      </div>

      {items.length === 0 &&
        (isLoading || error ? (
          <PlaylistViewSkeleton withSidePanel={false} />
        ) : (
          <EmptyState
            icon="history"
            title={searchQuery.trim() ? t('historyPage.noResults') : t('historyPage.emptyState')}
            description={searchQuery.trim() ? undefined : t('historyPage.emptyStateDescription')}
          />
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
                      onClick={() => handleItemClick(item)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          handleItemClick(item)
                        }
                      }}
                      tabIndex={0}
                    >
                      <div className={styles.videoSurface}>
                        <div className={styles.thumbnailWrapper}>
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
                        </div>
                        <div className={styles.videoInfo}>
                          {item.watchCount > 1 && (
                            <span className={styles.viewCount}>
                              {t('historyPage.watchCount', { count: item.watchCount })}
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
    </PageContainer>
  )
}
