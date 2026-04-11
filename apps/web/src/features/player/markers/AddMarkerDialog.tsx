import { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCreateMarker } from '@/api/markers'
import { useFocusTrap } from '@/hooks/use-focus-trap'
import { usePlayerStore } from '@/stores/player-store'
import { useToastStore } from '@/stores/toast-store'
import { formatSeconds } from '@/lib/description-parser'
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
    const t = usePlayerStore.getState().getCurrentTime()
    return typeof t === 'number' && isFinite(t) ? Math.floor(t) : 0
  })
  const { mutate, isPending } = useCreateMarker()
  const dialogRef = useFocusTrap()
  const titleId = useId()

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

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
    <div className={styles.overlay} onClick={onClose}>
      <div
        ref={dialogRef as React.RefObject<HTMLDivElement>}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        <div id={titleId} className={styles.title}>
          {t('addMarkerDialog.title', { time: formatSeconds(position) })}
        </div>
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
        <div className={styles.actions}>
          <button type="button" className={styles.cancelButton} onClick={onClose}>
            {t('addMarkerDialog.cancel')}
          </button>
          <button
            type="button"
            className={styles.confirmButton}
            onClick={handleConfirm}
            disabled={isPending}
          >
            {t('addMarkerDialog.confirm')}
          </button>
        </div>
      </div>
    </div>
  )
}
