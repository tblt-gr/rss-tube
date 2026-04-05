import { useTranslation } from 'react-i18next'
import type { Marker } from '@shared/schemas/marker.schema'
import { formatSeconds } from '@/lib/description-parser'
import { Icon } from '@/components/Icon'
import { CollapsibleSection } from './CollapsibleSection'
import styles from './MarkersPanel.module.css'

interface MarkersPanelProps {
  markers: Marker[]
  onMarkerClick: (seconds: number) => void
  onDeleteMarker: (markerId: number) => void
}

export function MarkersPanel({ markers, onMarkerClick, onDeleteMarker }: MarkersPanelProps) {
  const { t } = useTranslation()

  return (
    <CollapsibleSection title={t('player.markers')}>
      {markers.length === 0 ? (
        <p className={styles.empty}>{t('player.noMarkers')}</p>
      ) : (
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
      )}
    </CollapsibleSection>
  )
}
