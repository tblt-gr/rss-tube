import { type CSSProperties, useMemo } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import type { Marker } from '@shared/schemas/marker.schema'
import { formatTimecode } from '@/lib/format-duration'
import { Icon } from '@/components/ui/icon/Icon'
import { CollapsibleSection } from '@/components/ui/collapsible-section/CollapsibleSection'
import styles from './MarkersPanel.module.css'

interface MarkersPanelProps {
  markers: Marker[]
  currentSeconds?: number
  onMarkerClick: (seconds: number) => void
  onEditMarker: (marker: Marker) => void
  onDeleteMarker: (markerId: number) => void
  defaultExpanded?: boolean
}

export function MarkersPanel({
  markers,
  currentSeconds = 0,
  onMarkerClick,
  onEditMarker,
  onDeleteMarker,
  defaultExpanded,
}: MarkersPanelProps) {
  const { t } = useTranslation()

  const nextMarker = useMemo(
    () =>
      markers.reduce<Marker | null>(
        (nearest, m) =>
          m.position > currentSeconds && (!nearest || m.position < nearest.position) ? m : nearest,
        null,
      ),
    [markers, currentSeconds],
  )

  const timecodeWidth = useMemo(() => {
    const maxSeconds = markers.reduce((max, m) => Math.max(max, m.position), 0)
    return `${formatTimecode(maxSeconds).length}ch`
  }, [markers])

  if (markers.length === 0) return null

  const collapsedContent = (
    <span className={styles.collapsedLabel}>
      {nextMarker ? (
        <Trans
          i18nKey="player.upNextEntry"
          values={{ time: formatTimecode(nextMarker.position), label: nextMarker.note }}
          components={[
            <button
              type="button"
              className={styles.collapsedTime}
              onClick={() => onMarkerClick(nextMarker.position)}
              aria-label={t('player.markerAt', { time: formatTimecode(nextMarker.position) })}
            />,
          ]}
        />
      ) : (
        t('player.markersEnd')
      )}
    </span>
  )

  return (
    <CollapsibleSection
      title={t('player.markers')}
      defaultExpanded={defaultExpanded}
      collapsedContent={collapsedContent}
      collapsedClassName={styles.collapsed}
    >
      <ul
        role="list"
        className={styles.list}
        style={{ '--timecode-width': timecodeWidth } as CSSProperties}
      >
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
