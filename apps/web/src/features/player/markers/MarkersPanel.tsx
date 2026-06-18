import { useTranslation } from 'react-i18next'
import type { Marker } from '@shared/schemas/marker.schema'
import { formatSeconds } from '@/lib/description-parser'
import { CollapsibleSection } from '@/components/ui/collapsible-section/CollapsibleSection'
import styles from './MarkersPanel.module.css'
import { IconButton } from '@/components/ui/icon-button/IconButton.tsx'

interface MarkersPanelProps {
  markers: Marker[]
  onMarkerClick: (seconds: number) => void
  onEditMarker: (marker: Marker) => void
  onDeleteMarker: (markerId: number) => void
  defaultExpanded?: boolean
}

export function MarkersPanel({
  markers,
  onMarkerClick,
  onEditMarker,
  onDeleteMarker,
  defaultExpanded,
}: MarkersPanelProps) {
  const { t } = useTranslation()

  if (markers.length === 0) return null

  return (
    <CollapsibleSection title={t('player.markers')} defaultExpanded={defaultExpanded}>
      <ul role="list" className={styles.list}>
        {markers.map((marker) => (
          <li key={marker.id} className={styles.item}>
            <button
              className={styles.markerButton}
              onClick={() => onMarkerClick(marker.position)}
              aria-label={t('player.markerAt', { time: formatSeconds(marker.position) })}
            >
              <span className={styles.timecode}>{formatSeconds(marker.position)}</span>
              <span className={styles.note}>{marker.note}</span>
            </button>
            <IconButton
              className={styles.editButton}
              onClick={() => onEditMarker(marker)}
              label={t('markersPage.contextMenu.editMarker')}
              icon="edit"
            />
            <IconButton
              className={styles.deleteButton}
              onClick={() => onDeleteMarker(marker.id)}
              label={t('player.deleteMarker')}
              icon="close"
            />
          </li>
        ))}
      </ul>
    </CollapsibleSection>
  )
}
