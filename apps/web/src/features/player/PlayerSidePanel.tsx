import type { Marker } from '@shared/schemas/marker.schema'
import type { Video } from '@shared/schemas/video.schema'
import { QueuePanel } from './queue/QueuePanel'
import { ChaptersPanel } from './chapters/ChaptersPanel'
import { MarkersPanel } from './markers/MarkersPanel'

interface Chapter {
  seconds: number
  label: string
}

interface PlayerSidePanelProps {
  chapters: Chapter[]
  markers: Marker[]
  onChapterClick: (seconds: number) => void
  onMarkerClick: (seconds: number) => void
  onDeleteMarker: (markerId: number) => void
  onWatchLater: (video: Video) => void
  onSaveToPlaylist: (video: Video) => void
  isMobile?: boolean
}

export function PlayerSidePanel({
  chapters,
  markers,
  onChapterClick,
  onMarkerClick,
  onDeleteMarker,
  onWatchLater,
  onSaveToPlaylist,
  isMobile,
}: PlayerSidePanelProps) {
  return (
    <>
      <QueuePanel onWatchLater={onWatchLater} onSaveToPlaylist={onSaveToPlaylist} defaultExpanded={!isMobile} />
      <ChaptersPanel chapters={chapters} onChapterClick={onChapterClick} defaultExpanded={!isMobile} />
      <MarkersPanel markers={markers} onMarkerClick={onMarkerClick} onDeleteMarker={onDeleteMarker} defaultExpanded={!isMobile} />
    </>
  )
}
