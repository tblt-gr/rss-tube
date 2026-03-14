import type { Video } from '@shared/schemas/video.schema'
import { VideoCard } from './VideoCard'
import styles from './FeedGrid.module.css'

interface FeedGridProps {
  videos: Video[]
  onPlay: (video: Video) => void
  onHide?: (video: Video) => void
  onWatchLater?: (video: Video) => void
  onAddToQueue?: (video: Video) => void
  onContextMenu?: (video: Video, anchor: HTMLElement) => void
}

export function FeedGrid({
  videos,
  onPlay,
  onHide,
  onWatchLater,
  onAddToQueue,
  onContextMenu,
}: FeedGridProps) {
  return (
    <div className={styles.grid}>
      {videos.map((video) => (
        <VideoCard
          key={video.id}
          video={video}
          onPlay={onPlay}
          onHide={onHide}
          onWatchLater={onWatchLater}
          onAddToQueue={onAddToQueue}
          onContextMenu={onContextMenu}
        />
      ))}
    </div>
  )
}
