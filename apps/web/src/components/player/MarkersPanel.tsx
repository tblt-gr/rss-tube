import { useTranslation } from 'react-i18next'
import { formatSeconds } from '@/lib/description-parser'
import { CollapsibleSection } from './CollapsibleSection'
import styles from './MarkersPanel.module.css'

interface Marker {
  id: number
  seconds: number
  note: string
}

interface MarkersPanelProps {
  markers: Marker[]
  onMarkerClick: (seconds: number) => void
}

export function MarkersPanel({ markers, onMarkerClick }: MarkersPanelProps) {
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
                onClick={() => onMarkerClick(marker.seconds)}
                aria-label={t('player.chapterAt', { time: formatSeconds(marker.seconds) })}
              >
                <span className={styles.timecode}>{formatSeconds(marker.seconds)}</span>
                <span className={styles.note}>{marker.note}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </CollapsibleSection>
  )
}
