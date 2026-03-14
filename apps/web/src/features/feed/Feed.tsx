import { useState } from 'react'
import type { Video } from '@shared/schemas/video.schema'
import { useFeedVideos } from '@/api/feed'
import { usePlayerStore } from '@/stores/playerStore'
import { EmptyState } from './EmptyState'
import { FeedGrid } from './FeedGrid'
import { Pagination } from './Pagination'
import styles from './Feed.module.css'

const DEFAULT_LIMIT = 30

export function Feed() {
  const [page, setPage] = useState(1)
  const play = usePlayerStore((s) => s.play)

  const { data, isLoading, isError } = useFeedVideos({ page, limit: DEFAULT_LIMIT })

  const handlePlay = (video: Video) => {
    play(video)
  }

  if (isLoading) return null
  if (isError) return <div className={styles.container}>Erreur de chargement du feed.</div>
  if (!data) return null

  if (data.videos.length === 0) {
    return (
      <div className={styles.container}>
        <EmptyState />
      </div>
    )
  }

  return (
    <div className={styles.container}>
      <FeedGrid videos={data.videos} onPlay={handlePlay} />
      <Pagination page={data.page} totalPages={data.totalPages} onPageChange={setPage} />
    </div>
  )
}
