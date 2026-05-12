import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { useVideoSuggestions } from '@/api/videos'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check'
import { useContextMenuState } from '@/hooks/use-context-menu-state'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { createVideoContextMenuItems } from '@/components/ui/context-menu/video-context-menu'
import { CollapsibleSection } from '@/components/ui/collapsible-section/CollapsibleSection'
import { Skeleton } from '@/components/skeleton/Skeleton'
import { SubscribeConfirmDialog } from '@/components/ui/subscribe-confirm-dialog/SubscribeConfirmDialog.js'
import { VideoListItem } from '@/components/ui/video-list-item/VideoListItem.js'
import styles from './SuggestionsPanel.module.css'

interface SuggestionsPanelProps {
  videoId: number
  onPlayVideo: (video: Video) => void
  onAddToQueue: (video: Video) => void
  onWatchLater: (video: Video) => void
  onSaveToPlaylist: (video: Video) => void
  defaultExpanded?: boolean
}

export function SuggestionsPanel({
  videoId,
  onPlayVideo,
  onAddToQueue,
  onWatchLater,
  onSaveToPlaylist,
  defaultExpanded,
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
      <CollapsibleSection title={t('player.suggestions')} defaultExpanded={defaultExpanded}>
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className={styles.skeletonItem} aria-hidden="true">
            <Skeleton width={160} height={90} />
            <div className={styles.skeletonInfo}>
              <Skeleton width="80%" height={13} />
              <Skeleton width="50%" height={12} />
            </div>
          </div>
        ))}
      </CollapsibleSection>
    )
  }

  if (!data || data.videos.length === 0) return null

  return (
    <>
      <CollapsibleSection title={t('player.suggestions')} defaultExpanded={defaultExpanded}>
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
                compact
                thumbnailAriaHidden
                thumbnailTabIndex={-1}
                menuExpanded={activeMenuVideoId === video.id}
              />
            </li>
          ))}
        </ul>
      </CollapsibleSection>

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
