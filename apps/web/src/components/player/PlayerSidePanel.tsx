import type { Marker } from '@shared/schemas/marker.schema'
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
}

export function PlayerSidePanel({
  chapters,
  markers,
  onChapterClick,
  onMarkerClick,
  onDeleteMarker,
}: PlayerSidePanelProps) {
  return (
    <>
      <ChaptersPanel chapters={chapters} onChapterClick={onChapterClick} />
      <MarkersPanel markers={markers} onMarkerClick={onMarkerClick} onDeleteMarker={onDeleteMarker} />
    </>
  )
}
