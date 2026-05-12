import type { Marker } from '@shared/schemas/marker.schema'
import type { Video } from '@shared/schemas/video.schema'
import { QueuePanel } from './queue/QueuePanel'
import { ChaptersPanel } from './chapters/ChaptersPanel'
import { MarkersPanel } from './markers/MarkersPanel'
import { SuggestionsPanel } from './suggestions/SuggestionsPanel'

interface Chapter {
  seconds: number
  label: string
}

interface PlayerSidePanelProps {
  currentVideoId: number
  chapters: Chapter[]
  markers: Marker[]
  onChapterClick: (seconds: number) => void
  onMarkerClick: (seconds: number) => void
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
  markers,
  onChapterClick,
  onMarkerClick,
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
        onChapterClick={onChapterClick}
        defaultExpanded={!isMobile}
      />
      <MarkersPanel
        markers={markers}
        onMarkerClick={onMarkerClick}
        onDeleteMarker={onDeleteMarker}
        defaultExpanded={!isMobile}
      />
      <SuggestionsPanel
        videoId={currentVideoId}
        onPlayVideo={onPlayVideo}
        onAddToQueue={onAddToQueue}
        onWatchLater={onWatchLater}
        onSaveToPlaylist={onSaveToPlaylist}
      />
    </>
  )
}
