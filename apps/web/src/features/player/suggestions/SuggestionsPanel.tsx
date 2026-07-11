import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { useVideoSuggestions } from '@/api/videos'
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
            <li key={video.id} className={styles.item}>
              <VideoListItem
                video={video}
                onPlay={onPlayVideo}
                playButtonLabel={t('player.playQueueVideo', { title: video.title })}
                titleButtonLabel={t('player.playQueueVideo', { title: video.title })}
                menuButtonLabel={t('player.queueItemOptions', { title: video.title })}
                onMenuClick={(item, anchor) => menu.open(anchor, item)}
                onNavigateToChannel={navigateToChannel}
                surfacePlayable
                largeThumbnail
                thumbnailAriaHidden
                thumbnailTabIndex={-1}
                menuExpanded={activeMenuVideoId === video.id}
              />
            </li>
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
