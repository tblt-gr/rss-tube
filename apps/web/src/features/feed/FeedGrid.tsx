import type { Video } from '@shared/schemas/video.schema'
import { VideoCard } from './VideoCard'
import styles from './FeedGrid.module.css'

interface FeedGridProps {
  videos: Video[]
  onPlay: (video: Video) => void
}

export function FeedGrid({ videos, onPlay }: FeedGridProps) {
  return (
    <div className={styles.grid}>
      {videos.map((video) => (
        <VideoCard key={video.id} video={video} onPlay={onPlay} />
      ))}
    </div>
  )
}
