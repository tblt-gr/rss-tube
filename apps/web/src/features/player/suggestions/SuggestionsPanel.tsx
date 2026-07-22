import { useMemo, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import type { Video, VideoSuggestionsResponse } from '@shared/schemas/video.schema'
import { useVideoSuggestions } from '@/api/videos'
import { useDebounce } from '@/hooks/use-debounce'
import { useDominantColor, isColorNearBackground } from '@/hooks/use-dominant-color'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { createVideoContextMenuItems } from '@/components/ui/context-menu/video-context-menu'
import { Chip } from '@/components/ui/chip/Chip'
import { Skeleton } from '@/components/skeleton/Skeleton'
import { usePlayerStore } from '@/stores/player-store'
import { SubscribeConfirmDialog } from '@/features/player/subscribe-confirm-dialog/SubscribeConfirmDialog'
import { VideoListItem } from '@/components/ui/video-list-item/VideoListItem'
import { SuggestionsSourceChips } from './SuggestionsSourceChips'
import styles from './SuggestionsPanel.module.css'

type SuggestionsFilter =
  | { source: undefined }
  | { source: 'channel' }
  | { source: 'resume' }
  | { source: 'category'; categoryId: number }

const ALL_FILTER: SuggestionsFilter = { source: undefined }

const SUGGESTIONS_EXCLUDE_LIMIT = 100

const SUGGESTIONS_EXCLUDE_DEBOUNCE_MS = 300

type ChipMeta = Pick<VideoSuggestionsResponse, 'channel' | 'categories' | 'hasResume'>

interface SuggestionsPanelProps {
  videoId: number
  onPlayVideo: (video: Video) => void
  onAddToQueue: (video: Video) => void
  onWatchLater: (video: Video) => void
  onSaveToPlaylist: (video: Video) => void
}

export function SuggestionsPanel({
  videoId,
  onPlayVideo,
  onAddToQueue,
  onWatchLater,
  onSaveToPlaylist,
}: SuggestionsPanelProps) {
  const { t } = useTranslation()
  const [filter, setFilter] = useState<SuggestionsFilter>(ALL_FILTER)
  const queue = usePlayerStore((s) => s.queue)
  const excludeIds = useMemo(
    () => queue.slice(0, SUGGESTIONS_EXCLUDE_LIMIT).map((v) => v.id),
    [queue],
  )
  const debouncedExcludeIds = useDebounce(excludeIds, SUGGESTIONS_EXCLUDE_DEBOUNCE_MS)

  const { data, isLoading, isPlaceholderData } = useVideoSuggestions(
    videoId,
    debouncedExcludeIds.length > 0 ? { ...filter, excludeIds: debouncedExcludeIds } : filter,
  )
  const chipMetaRef = useRef<ChipMeta | null>(null)
  const queueIds = useMemo(() => new Set(queue.map((v) => v.id)), [queue])
  const videos = useMemo(
    () => data?.videos.filter((v) => !queueIds.has(v.id)) ?? [],
    [data, queueIds],
  )
  const menu = useContextMenuState<Video>()
  const { navigateToChannel, pendingChannel, clearPendingChannel } =
    useChannelNavigateWithSubscribeCheck()
  const menuVideo = menu.data
  const activeMenuVideoId = menuVideo?.id ?? null

  const menuItems: ContextMenuEntry[] = menuVideo
    ? createVideoContextMenuItems(menuVideo, t, [
        { type: 'addToQueue', onSelect: onAddToQueue },
        { type: 'watchLater', onSelect: onWatchLater },
        { type: 'saveToPlaylist', onSelect: onSaveToPlaylist },
      ])
    : []

  if (isLoading) {
    return (
      <div className={`${styles.panel} ${styles.skeletonList}`}>
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className={styles.skeletonItem} aria-hidden="true">
            <div className={styles.skeletonThumb}>
              <Skeleton width="100%" height="100%" />
            </div>
            <div className={styles.skeletonInfo}>
              <Skeleton width="80%" height={14} />
              <Skeleton width="50%" height={14} />
              <Skeleton width="35%" height={14} />
            </div>
            <span className={styles.skeletonMenu} />
          </div>
        ))}
      </div>
    )
  }

  if (!data) return null

  if (filter.source === undefined && !isPlaceholderData) {
    chipMetaRef.current = {
      channel: data.channel,
      categories: data.categories,
      hasResume: data.hasResume,
    }
  }
  const chipMeta = chipMetaRef.current

  const showChips =
    chipMeta !== null &&
    (chipMeta.channel !== null || chipMeta.categories.length > 0 || chipMeta.hasResume)

  if (videos.length === 0 && !showChips) return null

  return (
    <>
      <div className={styles.panel}>
        {showChips && chipMeta && (
          <SuggestionsSourceChips>
            <Chip active={filter.source === undefined} onClick={() => setFilter(ALL_FILTER)}>
              {t('player.suggestionsSourceAll')}
            </Chip>
            {chipMeta.channel && (
              <Chip
                active={filter.source === 'channel'}
                onClick={() => setFilter({ source: 'channel' })}
              >
                {chipMeta.channel.name}
              </Chip>
            )}
            {chipMeta.categories.map((category) => (
              <Chip
                key={category.id}
                active={filter.source === 'category' && filter.categoryId === category.id}
                onClick={() => setFilter({ source: 'category', categoryId: category.id })}
              >
                {category.name}
              </Chip>
            ))}
            {chipMeta.hasResume && (
              <Chip
                active={filter.source === 'resume'}
                onClick={() => setFilter({ source: 'resume' })}
              >
                {t('player.suggestionsSourceResume')}
              </Chip>
            )}
          </SuggestionsSourceChips>
        )}
        {videos.length === 0 ? (
          <p className={styles.empty} aria-live="polite">
            {t('player.suggestionsSourceEmpty')}
          </p>
        ) : (
          <ul role="list" className={styles.list}>
            {videos.map((video) => (
              <SuggestionItem
                key={video.id}
                video={video}
                onPlayVideo={onPlayVideo}
                onNavigateToChannel={navigateToChannel}
                onMenuClick={(item, anchor) => menu.open(anchor, item)}
                menuExpanded={activeMenuVideoId === video.id}
              />
            ))}
          </ul>
        )}
      </div>

      {menu.anchor && (
        <ContextMenu
          anchor={menu.anchor}
          items={menuItems}
          placement="bottom-end"
          onClose={menu.close}
        />
      )}

      {pendingChannel && (
        <SubscribeConfirmDialog
          channelName={pendingChannel.name}
          channelYoutubeId={pendingChannel.youtubeId}
          onClose={clearPendingChannel}
        />
      )}
    </>
  )
}

interface SuggestionItemProps {
  video: Video
  onPlayVideo: (video: Video) => void
  onNavigateToChannel: (youtubeId: string, name: string) => void
  onMenuClick: (video: Video, anchor: HTMLElement) => void
  menuExpanded: boolean
}

function SuggestionItem({
  video,
  onPlayVideo,
  onNavigateToChannel,
  onMenuClick,
  menuExpanded,
}: SuggestionItemProps) {
  const { t } = useTranslation()
  const [hovered, setHovered] = useState(false)
  const dominantColor = useDominantColor(video.thumbnailUrl ?? undefined, hovered)
  const tinted = useMemo(() => !isColorNearBackground(dominantColor), [dominantColor])

  return (
    <li
      className={`grow-hover-surface ${styles.item}`}
      style={{ '--dominant-color': dominantColor } as CSSProperties}
      data-tinted={tinted}
      onPointerEnter={() => setHovered(true)}
    >
      <VideoListItem
        video={video}
        onPlay={onPlayVideo}
        playButtonLabel={t('player.playQueueVideo', { title: video.title })}
        titleButtonLabel={t('player.playQueueVideo', { title: video.title })}
        menuButtonLabel={t('player.queueItemOptions', { title: video.title })}
        onMenuClick={onMenuClick}
        onNavigateToChannel={onNavigateToChannel}
        surfacePlayable
        largeThumbnail
        thumbnailAriaHidden
        thumbnailTabIndex={-1}
        menuExpanded={menuExpanded}
      />
    </li>
  )
}
