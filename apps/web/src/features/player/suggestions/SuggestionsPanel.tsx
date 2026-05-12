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
import { ChannelNameLink } from '@/components/ui/channel-name-link/ChannelNameLink.js'
import { IconButton } from '@/components/ui/icon-button/IconButton.js'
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
              {video.thumbnailUrl ? (
                <button
                  className={styles.thumbnailButton}
                  onClick={() => onPlayVideo(video)}
                  aria-hidden="true"
                  tabIndex={-1}
                >
                  <img
                    className={styles.thumbnail}
                    src={video.thumbnailUrl}
                    alt=""
                    loading="lazy"
                  />
                  {video.savedPosition != null &&
                    video.savedPosition > 0 &&
                    video.duration != null && (
                      <div
                        className={styles.progressBar}
                        role="progressbar"
                        aria-valuenow={video.savedPosition}
                        aria-valuemin={0}
                        aria-valuemax={video.duration}
                        aria-label={t('videoCard.watchProgress')}
                      >
                        <div
                          className={styles.progressFill}
                          style={{
                            width: `${Math.min(100, (video.savedPosition / video.duration) * 100)}%`,
                          }}
                        />
                      </div>
                    )}
                </button>
              ) : (
                <div className={styles.thumbnailPlaceholder} aria-hidden="true" />
              )}

              <div className={styles.videoInfo}>
                <button
                  className={styles.playButton}
                  onClick={() => onPlayVideo(video)}
                  aria-label={t('player.playQueueVideo', { title: video.title })}
                >
                  <span className={styles.videoTitle}>{video.title}</span>
                </button>
                <ChannelNameLink
                  channelName={video.channelName}
                  channelYoutubeId={video.channelYoutubeId}
                  channelYoutubeUrl={video.channelYoutubeUrl}
                  onNavigate={navigateToChannel}
                />
              </div>

              <IconButton
                label={t('player.queueItemOptions', { title: video.title })}
                aria-haspopup="menu"
                aria-expanded={activeMenuVideoId === video.id}
                onClick={(e) => {
                  e.stopPropagation()
                  menu.open(e.currentTarget, video)
                }}
                icon="more-vert"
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
