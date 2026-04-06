import { useTranslation } from 'react-i18next'
import type { Marker } from '@shared/schemas/marker.schema'
import { usePlayerStore } from '@/stores/playerStore'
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
  const currentVideo = usePlayerStore((s) => s.currentVideo)
  const addToQueue = usePlayerStore((s) => s.addToQueue)

  return (
    <CollapsibleSection title={t('player.markers')}>
      {currentVideo && (
        <div className={styles.addToQueueRow}>
          <button
            className={styles.addToQueueButton}
            aria-label={t('player.addCurrentToQueue')}
            onClick={() => addToQueue(currentVideo)}
          >
            <Icon name="queue-add" aria-hidden />
            {t('player.addCurrentToQueue')}
          </button>
        </div>
      )}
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
