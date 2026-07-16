import { useMemo, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { useVideoSuggestions } from '@/api/videos'
import { useDominantColor, isColorNearBackground } from '@/hooks/use-dominant-color'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { createVideoContextMenuItems } from '@/components/ui/context-menu/video-context-menu'
import { Skeleton } from '@/components/skeleton/Skeleton'
import { SubscribeConfirmDialog } from '@/features/player/subscribe-confirm-dialog/SubscribeConfirmDialog'
import { VideoListItem } from '@/components/ui/video-list-item/VideoListItem'
import styles from './SuggestionsPanel.module.css'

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
  const { data, isLoading } = useVideoSuggestions(videoId)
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
      <div className={styles.panel}>
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className={styles.skeletonItem} aria-hidden="true">
            <div className={styles.skeletonThumb}>
              <Skeleton width="100%" height="100%" />
            </div>
            <div className={styles.skeletonInfo}>
              <Skeleton width="80%" height={13} />
              <Skeleton width="50%" height={12} />
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (!data || data.videos.length === 0) return null

  return (
    <>
      <div className={styles.panel}>
        <ul role="list" className={styles.list}>
          {data.videos.map((video) => (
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
