import { VideoCardSkeleton } from '@/components/skeleton/video-card/VideoCardSkeleton'
import styles from './FeedSkeleton.module.css'
import { DEFAULT_FEED_COLUMNS, DEFAULT_PAGE_LIMIT } from '@shared/constants'
import { getResponsiveFeedColumnVars } from '@/lib/responsive-feed-columns'

interface FeedSkeletonProps {
  count?: number
  columnCount?: number
  showChannelName?: boolean
}

export function FeedSkeleton({
  count = DEFAULT_PAGE_LIMIT,
  columnCount = DEFAULT_FEED_COLUMNS,
  showChannelName = true,
}: FeedSkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={styles.grid}
      style={getResponsiveFeedColumnVars(columnCount)}
    >
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={styles.card} data-testid="feed-skeleton-card">
          <VideoCardSkeleton
            showChannelName={showChannelName}
            thumbnailTestId="feed-skeleton-thumbnail"
            avatarTestId="feed-skeleton-avatar"
            textTestId="feed-skeleton-text"
          />
        </div>
      ))}
    </div>
  )
}
