import type { Marker } from '@shared/schemas/marker.schema'
import type { Video } from '@shared/schemas/video.schema'
import { QueuePanel } from '@/features/player/queue/QueuePanel'
import { ChaptersPanel } from '@/features/player/chapters/ChaptersPanel'
import { MarkersPanel } from '@/features/player/markers/MarkersPanel'
import { SuggestionsPanel } from '@/features/player/suggestions/SuggestionsPanel'

interface Chapter {
  seconds: number
  label: string
}

interface PlayerSidePanelProps {
  currentVideoId: number
  chapters: Chapter[]
  activeChapterSeconds: number | null
  markers: Marker[]
  currentSeconds?: number
  onChapterClick: (seconds: number) => void
  onMarkerClick: (seconds: number) => void
  onEditMarker: (marker: Marker) => void
  onDeleteMarker: (markerId: number) => void
  onPlayVideo: (video: Video) => void
  onAddToQueue: (video: Video) => void
  onWatchLater: (video: Video) => void
  onSaveToPlaylist: (video: Video) => void
  isMobile?: boolean
}

export function PlayerSidePanel({
  currentVideoId,
  chapters,
  activeChapterSeconds,
  markers,
  currentSeconds,
  onChapterClick,
  onMarkerClick,
  onEditMarker,
  onDeleteMarker,
  onPlayVideo,
  onAddToQueue,
  onWatchLater,
  onSaveToPlaylist,
  isMobile,
}: PlayerSidePanelProps) {
  return (
    <>
      <QueuePanel
        onWatchLater={onWatchLater}
        onSaveToPlaylist={onSaveToPlaylist}
        defaultExpanded={!isMobile}
      />
      <ChaptersPanel
        chapters={chapters}
        activeChapterSeconds={activeChapterSeconds}
        onChapterClick={onChapterClick}
        defaultExpanded={!isMobile}
      />
      <MarkersPanel
        markers={markers}
        currentSeconds={currentSeconds}
        onMarkerClick={onMarkerClick}
        onEditMarker={onEditMarker}
        onDeleteMarker={onDeleteMarker}
        defaultExpanded={!isMobile}
      />
      <SuggestionsPanel
        key={currentVideoId}
        videoId={currentVideoId}
        onPlayVideo={onPlayVideo}
        onAddToQueue={onAddToQueue}
        onWatchLater={onWatchLater}
        onSaveToPlaylist={onSaveToPlaylist}
      />
    </>
  )
}
