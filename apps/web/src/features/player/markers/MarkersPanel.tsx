import { useTranslation } from 'react-i18next'
import type { Marker } from '@shared/schemas/marker.schema'
import { formatTimecode } from '@/lib/format-duration'
import { Icon } from '@/components/ui/icon/Icon'
import { CollapsibleSection } from '@/components/ui/collapsible-section/CollapsibleSection'
import styles from './MarkersPanel.module.css'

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
              aria-label={t('player.markerAt', { time: formatTimecode(marker.position) })}
            >
              <span className={styles.timecode}>{formatTimecode(marker.position)}</span>
              <span className={styles.note}>{marker.note}</span>
            </button>
            <button
              className={styles.editButton}
              onClick={() => onEditMarker(marker)}
              aria-label={t('markersPage.contextMenu.editMarker')}
            >
              <Icon name="edit" aria-hidden />
            </button>
            <button
              className={styles.deleteButton}
              onClick={() => onDeleteMarker(marker.id)}
              aria-label={t('player.deleteMarker')}
            >
              <Icon name="close" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </CollapsibleSection>
  )
}
