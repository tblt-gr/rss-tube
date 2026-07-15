import type { Video } from '@shared/schemas/video.schema'
import { DEFAULT_FEED_COLUMNS } from '@shared/constants'
import { getResponsiveFeedColumnVars } from '@/lib/responsive-feed-columns'
import { VideoCard } from '@/features/feed/video-card/VideoCard'
import styles from './FeedGrid.module.css'

interface FeedGridProps {
  videos: Video[]
  onPlay: (video: Video) => void
  onHide?: (video: Video) => void
  onWatchLater?: (video: Video) => void
  onAddToQueue?: (video: Video) => void
  onContextMenu?: (video: Video, anchor: HTMLElement) => void
  activeVideoId?: number | null
  highlightQuery?: string
  columnCount?: number
  showChannelName?: boolean
  dimHidden?: boolean
}

export function FeedGrid({
  videos,
  onPlay,
  onHide,
  onWatchLater,
  onAddToQueue,
  onContextMenu,
  activeVideoId,
  highlightQuery,
  columnCount = DEFAULT_FEED_COLUMNS,
  showChannelName = true,
  dimHidden = true,
}: FeedGridProps) {
  return (
    <div className={styles.grid} style={getResponsiveFeedColumnVars(columnCount)}>
      {videos.map((video) => (
        <VideoCard
          key={video.id}
          video={video}
          onPlay={onPlay}
          onHide={onHide}
          onWatchLater={onWatchLater}
          onAddToQueue={onAddToQueue}
          onContextMenu={onContextMenu}
          menuOpen={video.id === activeVideoId}
          highlightQuery={highlightQuery}
          showChannelName={showChannelName}
          dimHidden={dimHidden}
        />
      ))}
    </div>
  )
}
