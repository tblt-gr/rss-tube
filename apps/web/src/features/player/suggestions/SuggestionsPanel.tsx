import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Video } from '@shared/schemas/video.schema'
import { useVideoSuggestions } from '@/api/videos'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check'
import { Icon } from '@/components/ui/icon/Icon'
import { ContextMenu, type ContextMenuEntry } from '@/components/ui/context-menu/ContextMenu'
import { CollapsibleSection } from '@/components/ui/collapsible-section/CollapsibleSection'
import { Skeleton } from '@/components/skeleton/Skeleton'
import { SubscribeConfirmDialog } from '@/components/ui/subscribe-confirm-dialog/SubscribeConfirmDialog'
import { ChannelNameLink } from '@/components/ui/channel-name-link/ChannelNameLink'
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
  const [menu, setMenu] = useState<{ video: Video; anchor: HTMLElement } | null>(null)
  const { navigateToChannel, pendingChannel, clearPendingChannel } =
    useChannelNavigateWithSubscribeCheck()

  const menuItems: ContextMenuEntry[] = menu
    ? [
        {
          icon: <Icon name="queue-add" aria-hidden />,
          label: t('feed.contextMenu.addToQueue'),
          onClick: () => onAddToQueue(menu.video),
        },
        {
          icon: <Icon name="watch-later" aria-hidden />,
          label: t('feed.contextMenu.watchLater'),
          onClick: () => onWatchLater(menu.video),
        },
        {
          icon: <Icon name="save-to-playlist" aria-hidden />,
          label: t('feed.contextMenu.saveToPlaylist'),
          onClick: () => onSaveToPlaylist(menu.video),
        },
      ]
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
                    alt={video.title}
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

              <button
                className={styles.menuButton}
                aria-label={t('player.queueItemOptions', { title: video.title })}
                aria-haspopup="menu"
                aria-expanded={menu?.video.id === video.id}
                onClick={(e) => {
                  e.stopPropagation()
                  setMenu({ video, anchor: e.currentTarget })
                }}
              >
                <Icon name="more-vert" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </CollapsibleSection>

      {menu && <ContextMenu anchor={menu.anchor} items={menuItems} onClose={() => setMenu(null)} />}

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
