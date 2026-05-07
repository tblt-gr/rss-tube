import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCreateChannel } from '@/api/channels'
import { useAddExternalVideoToPlaylist } from '@/api/playlists'
import { useFocusTrap } from '@/hooks/use-focus-trap'
import { useToastStore } from '@/stores/toast-store'
import { extractErrorCode } from '@/lib/extract-error-code'
import type { PlaylistVideoResponse } from '@shared/schemas/playlist.schema'
import styles from './AddExternalVideoDialog.module.css'

interface AddExternalVideoDialogProps {
  playlistSlug: string
  playlistName: string
  onClose: () => void
}

export function AddExternalVideoDialog({
  playlistSlug,
  playlistName,
  onClose,
}: AddExternalVideoDialogProps) {
  const { t } = useTranslation()
  const [input, setInput] = useState('')
  const [preview, setPreview] = useState<PlaylistVideoResponse | null>(null)
  const [subscribeChecked, setSubscribeChecked] = useState(false)
  const { mutate, isPending, error } = useAddExternalVideoToPlaylist()
  const { mutate: createChannel } = useCreateChannel()
  const push = useToastStore((s) => s.push)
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
      { playlistSlug, youtubeUrl: input.trim() },
      {
        onSuccess: (data) => {
          push(
            t('toast.externalVideoAdded', {
              title: data.video.title,
              playlistName,
            }),
          )
          setPreview(data)
          setInput('')

          if (subscribeChecked && data.video.channelYoutubeUrl) {
            const channelIdMatch = data.video.channelYoutubeUrl.match(/\/channel\/(UC[\w-]+)/)
            const channelId = channelIdMatch?.[1]
            if (!channelId) {
              push(t('addExternalVideoDialog.subscribeError', { error: 'invalid URL' }), 'error')
              return
            }
            const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`
            createChannel(
              { rssUrl },
              {
                onSuccess: (channel) => {
                  push(t('addExternalVideoDialog.subscribeSuccess', { channelName: channel.name }))
                },
                onError: (err) => {
                  const code = extractErrorCode(err)
                  push(
                    t('addExternalVideoDialog.subscribeError', {
                      error: t(`errors.${code ?? 'UNKNOWN'}`, { defaultValue: t('errors.UNKNOWN') }),
                    }),
                    'error',
                  )
                },
              },
            )
          }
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
        aria-label={t('addExternalVideoDialog.ariaLabel', { playlistName })}
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className={styles.title}>{t('addExternalVideoDialog.title')}</div>
        <label className={styles.label} htmlFor="youtube-url">
          {t('addExternalVideoDialog.label')}
        </label>
        <input
          id="youtube-url"
          className={styles.input}
          type="text"
          placeholder={t('addExternalVideoDialog.placeholder')}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          autoFocus
        />
        <div className={styles.hint}>
          {t('addExternalVideoDialog.hint')}
        </div>

        <label className={styles.checkboxLabel} htmlFor="subscribe-checkbox">
          <input
            id="subscribe-checkbox"
            type="checkbox"
            checked={subscribeChecked}
            onChange={(e) => setSubscribeChecked(e.target.checked)}
          />
          {t('addExternalVideoDialog.subscribeCheckbox')}
        </label>

        {error && (
          <div className={styles.error}>
            {(() => {
              const code = extractErrorCode(error)
              return t(`errors.${code ?? 'UNKNOWN'}`, { defaultValue: t('errors.UNKNOWN') })
            })()}
          </div>
        )}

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
            {t('common.close')}
          </button>
          <button
            type="submit"
            className={styles.submitButton}
            disabled={!input.trim() || isPending}
          >
            {isPending ? t('common.adding') : t('common.add')}
          </button>
        </div>
      </form>
    </div>
  )
}
