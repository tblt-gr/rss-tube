import { useEffect, useState } from 'react'
import { useAddExternalVideoToPlaylist } from '@/api/playlists'
import { useFocusTrap } from '@/hooks/useFocusTrap'
import type { PlaylistVideoResponse } from '@shared/schemas/playlist.schema'
import styles from './AddExternalVideoDialog.module.css'

interface AddExternalVideoDialogProps {
  playlistId: number
  playlistName: string
  onClose: () => void
}

export function AddExternalVideoDialog({
  playlistId,
  playlistName,
  onClose,
}: AddExternalVideoDialogProps) {
  const [input, setInput] = useState('')
  const [preview, setPreview] = useState<PlaylistVideoResponse | null>(null)
  const { mutate, isPending, error } = useAddExternalVideoToPlaylist()
  const dialogRef = useFocusTrap()

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim()) return

    mutate(
      { playlistId, youtubeUrl: input.trim() },
      {
        onSuccess: (data) => {
          setPreview(data)
          setInput('')
        },
      },
    )
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <form
        ref={dialogRef as React.RefObject<HTMLFormElement>}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label={`Ajouter une video a ${playlistName}`}
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className={styles.title}>Ajouter une video</div>
        <label className={styles.label} htmlFor="youtube-url">
          URL YouTube ou ID de la video
        </label>
        <input
          id="youtube-url"
          className={styles.input}
          type="text"
          placeholder="https://www.youtube.com/watch?v=... ou ID"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          autoFocus
        />
        <div className={styles.hint}>
          URL YouTube, URL courte (youtu.be/...) ou ID de la video (11 caracteres)
        </div>

        {error && <div className={styles.error}>{error.message}</div>}

        {preview && (
          <div className={styles.preview}>
            {preview.video.thumbnailUrl && (
              <img
                className={styles.previewThumbnail}
                src={preview.video.thumbnailUrl}
                alt={preview.video.title}
              />
            )}
            <div className={styles.previewInfo}>
              <div className={styles.previewTitle}>{preview.video.title}</div>
              <div className={styles.previewChannel}>{preview.video.channelName}</div>
            </div>
          </div>
        )}

        <div className={styles.actions}>
          <button type="button" className={styles.cancelButton} onClick={onClose}>
            Fermer
          </button>
          <button
            type="submit"
            className={styles.submitButton}
            disabled={!input.trim() || isPending}
          >
            {isPending ? 'Ajout...' : 'Ajouter'}
          </button>
        </div>
      </form>
    </div>
  )
}
