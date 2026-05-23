import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCreateMarker } from '@/api/markers'
import { usePlayerStore } from '@/stores/player-store'
import { useToastStore } from '@/stores/toast-store'
import { formatSeconds } from '@/lib/description-parser'
import { Dialog } from '@/components/ui/dialog/Dialog'
import styles from './AddMarkerDialog.module.css'

interface AddMarkerDialogProps {
  videoId: number
  onClose: () => void
}

export function AddMarkerDialog({ videoId, onClose }: AddMarkerDialogProps) {
  const { t } = useTranslation()
  const push = useToastStore((s) => s.push)
  const [note, setNote] = useState('')
  const [position] = useState(() => {
    const time = usePlayerStore.getState().getCurrentTime()
    return typeof time === 'number' && isFinite(time) ? Math.floor(time) : 0
  })
  const { mutate, isPending } = useCreateMarker()

  const handleConfirm = () => {
    mutate(
      { videoId, dto: { position, note: note.trim() || undefined } },
      {
        onSuccess: () => {
          push(t('toast.markerSaved', { time: formatSeconds(position) }))
          onClose()
        },
      },
    )
  }

  return (
    <Dialog
      title={t('addMarkerDialog.title', { time: formatSeconds(position) })}
      onClose={onClose}
      dialogClassName={styles.markerDialog}
      buttons={[
        { label: t('addMarkerDialog.cancel'), onClick: onClose, variant: 'ghost' },
        {
          label: t('addMarkerDialog.confirm'),
          onClick: handleConfirm,
          variant: 'primary',
          disabled: isPending,
        },
      ]}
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
      />
    </Dialog>
  )
}
