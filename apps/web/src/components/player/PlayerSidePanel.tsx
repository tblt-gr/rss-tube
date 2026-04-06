import type { Marker } from '@shared/schemas/marker.schema'
import type { Video } from '@shared/schemas/video.schema'
import { QueuePanel } from './QueuePanel'
import { ChaptersPanel } from './ChaptersPanel'
import { MarkersPanel } from './MarkersPanel'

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
}

export function PlayerSidePanel({
  chapters,
  markers,
  onChapterClick,
  onMarkerClick,
  onDeleteMarker,
  onWatchLater,
  onSaveToPlaylist,
}: PlayerSidePanelProps) {
  return (
    <>
      <QueuePanel onWatchLater={onWatchLater} onSaveToPlaylist={onSaveToPlaylist} />
      <ChaptersPanel chapters={chapters} onChapterClick={onChapterClick} />
      <MarkersPanel markers={markers} onMarkerClick={onMarkerClick} onDeleteMarker={onDeleteMarker} />
    </>
  )
}
