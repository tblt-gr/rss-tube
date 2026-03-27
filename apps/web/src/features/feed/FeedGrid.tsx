import type { Video } from '@shared/schemas/video.schema'
import { VideoCard } from './VideoCard'
import styles from './FeedGrid.module.css'

interface FeedGridProps {
  videos: Video[]
  onPlay: (video: Video) => void
  onHide?: (video: Video) => void
  onWatchLater?: (video: Video) => void
  onSaveToPlaylist?: (video: Video) => void
  onContextMenu?: (video: Video, anchor: HTMLElement) => void
  activeVideoId?: number | null
}

export function FeedGrid({
  videos,
  onPlay,
  onHide,
  onWatchLater,
  onSaveToPlaylist,
  onContextMenu,
  activeVideoId,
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
          onSaveToPlaylist={onSaveToPlaylist}
          onContextMenu={onContextMenu}
          menuOpen={video.id === activeVideoId}
        />
      ))}
    </div>
  )
}
