import type { Video } from '@shared/schemas/video.schema'
import { formatRelativeDate } from '@/lib/relative-date'
import styles from './VideoCard.module.css'

interface VideoCardProps {
  video: Video
  onPlay: (video: Video) => void
}

function channelUrl(youtubeId: string): string {
  return `https://www.youtube.com/watch?v=${youtubeId}`
}

export function VideoCard({ video, onPlay }: VideoCardProps) {
  return (
    <div className={styles.container}>
      <div className={styles.thumbnailWrapper} onClick={() => onPlay(video)}>
        {video.thumbnailUrl && (
          <img
            className={styles.thumbnail}
            src={video.thumbnailUrl}
            alt={video.title}
            loading="lazy"
          />
        )}
      </div>

      <div className={styles.title}>{video.title}</div>

      <div className={styles.info}>
        <a
          className={styles.channelName}
          href={channelUrl(video.youtubeId)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
        >
          {video.channelName}
        </a>
        <span className={styles.meta}>{formatRelativeDate(video.publishedAt)}</span>
      </div>
    </div>
  )
}
