import { useCallback, useMemo, useState } from 'react'
import type { Video } from '@shared/schemas/video.schema'
import { PlaylistSelectorDialog } from '@/features/playlists/dialogs/PlaylistSelectorDialog'

export function usePlaylistSelectorDialog() {
  const [video, setVideo] = useState<Video | null>(null)

  const openPlaylistSelector = useCallback((nextVideo: Video) => {
    setVideo(nextVideo)
  }, [])

  const playlistSelectorDialog = useMemo(
    () =>
      video ? (
        <PlaylistSelectorDialog
          videoId={video.id}
          videoTitle={video.title}
          videoThumbnailUrl={video.thumbnailUrl ?? undefined}
          onClose={() => setVideo(null)}
        />
      ) : null,
    [video],
  )

  return {
    openPlaylistSelector,
    playlistSelectorDialog,
  }
}
