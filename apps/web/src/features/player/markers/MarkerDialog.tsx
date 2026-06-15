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
  thumbnailUrl?: string
  videoTitle?: string
  marker?: Marker
  onClose: () => void
}

export function MarkerDialog({ videoId, thumbnailUrl, videoTitle, marker, onClose }: MarkerDialogProps) {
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
            push(t('toast.markerUpdated', { time: formatSeconds(position) }), 'success', thumbnailUrl, videoTitle)
            onClose()
          },
        },
      )
    } else {
      createMarker(
        { videoId, dto: { position, note: trimmedNote } },
        {
          onSuccess: () => {
            push(t('toast.markerSaved', { time: formatSeconds(position) }), 'success', thumbnailUrl, videoTitle)
            onClose()
          },
        },
      )
    }
  }

  const titleKey = isEditing ? 'markerDialog.editTitle' : 'markerDialog.addTitle'
  const title = t(titleKey, { time: formatSeconds(position) })
  const ariaLabel = isEditing ? title : t('markerDialog.addAriaLabel')
  const confirmLabel = isEditing ? t('markerDialog.editConfirm') : t('markerDialog.addConfirm')

  return (
    <Dialog
      title={title}
      onClose={onClose}
      dialogClassName={styles.dialog}
      buttons={[
        { label: t('markerDialog.cancel'), onClick: onClose, variant: 'ghost' },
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
        {t('markerDialog.noteLabel')}
      </label>
      <textarea
        id="marker-note"
        className={styles.textarea}
        placeholder={t('markerDialog.notePlaceholder')}
        value={note}
        maxLength={500}
        onChange={(e) => setNote(e.target.value)}
        autoFocus
      />
    </Dialog>
  )
}
