import { ChaptersPanel } from './ChaptersPanel'
import { MarkersPanel } from './MarkersPanel'

interface Marker {
  id: number
  seconds: number
  note: string
}

interface Chapter {
  seconds: number
  label: string
}

interface PlayerSidePanelProps {
  chapters: Chapter[]
  markers: Marker[]
  onChapterClick: (seconds: number) => void
  onMarkerClick: (seconds: number) => void
}

export function PlayerSidePanel({
  chapters,
  markers,
  onChapterClick,
  onMarkerClick,
}: PlayerSidePanelProps) {
  return (
    <>
      <ChaptersPanel chapters={chapters} onChapterClick={onChapterClick} />
      <MarkersPanel markers={markers} onMarkerClick={onMarkerClick} />
    </>
  )
}
