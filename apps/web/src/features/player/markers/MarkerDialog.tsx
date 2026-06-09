import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCreateMarker, useUpdateMarker } from '@/api/markers'
import { usePlayerStore } from '@/stores/player-store'
import { useToastStore } from '@/stores/toast-store'
import { formatSeconds } from '@/lib/description-parser'
import { Dialog } from '@/components/ui/dialog/Dialog'
import type { Marker } from '@shared/schemas/marker.schema'
import styles from './MarkerDialog.module.css'

interface MarkerDialogProps {
  videoId: number
  marker?: Marker
  onClose: () => void
}

export function MarkerDialog({ videoId, marker, onClose }: MarkerDialogProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const isEditing = !!marker

  const [note, setNote] = useState(marker?.note ?? '')
  const [position] = useState(() => {
    if (marker) return marker.position
    const time = usePlayerStore.getState().getCurrentTime()
    return typeof time === 'number' && isFinite(time) ? Math.floor(time) : 0
  })

  const { mutate: createMarker, isPending: isCreating } = useCreateMarker()
  const { mutate: updateMarker, isPending: isUpdating } = useUpdateMarker()

  const isPending = isCreating || isUpdating

  const handleConfirm = () => {
    const trimmedNote = note.trim() || undefined
    if (isEditing) {
      updateMarker(
        {
          videoId,
          markerId: marker.id,
          dto: { note: trimmedNote },
        },
        {
          onSuccess: () => {
            push(t('toast.markerUpdated', { time: formatSeconds(position) }))
            onClose()
          },
        },
      )
    } else {
      createMarker(
        { videoId, dto: { position, note: trimmedNote } },
        {
          onSuccess: () => {
            push(t('toast.markerSaved', { time: formatSeconds(position) }))
            onClose()
          },
        },
      )
    }
  }

  const title = isEditing
    ? t('editMarkerDialog.title', { time: formatSeconds(position) })
    : t('addMarkerDialog.title', { time: formatSeconds(position) })

  const ariaLabel = isEditing ? title : t('addMarkerDialog.ariaLabel')

  const confirmLabel = isEditing ? t('editMarkerDialog.confirm') : t('addMarkerDialog.confirm')

  return (
    <Dialog
      title={title}
      onClose={onClose}
      dialogClassName={styles.dialog}
      buttons={[
        { label: t('addMarkerDialog.cancel'), onClick: onClose, variant: 'ghost' },
        {
          label: confirmLabel,
          onClick: handleConfirm,
          variant: 'primary',
          disabled: isPending,
        },
      ]}
      ariaLabel={ariaLabel}
    >
      <label className={styles.label} htmlFor="marker-note">
        {t('addMarkerDialog.noteLabel')}
      </label>
      <textarea
        id="marker-note"
        className={styles.textarea}
        placeholder={t('addMarkerDialog.notePlaceholder')}
        value={note}
        maxLength={500}
        onChange={(e) => setNote(e.target.value)}
        autoFocus={isEditing}
      />
    </Dialog>
  )
}
