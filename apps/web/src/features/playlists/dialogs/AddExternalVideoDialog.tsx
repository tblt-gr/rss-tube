import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCreateChannel } from '@/api/channels'
import { useAddExternalVideoToPlaylist } from '@/api/playlists'
import { useToastStore } from '@/stores/toast-store'
import { extractErrorCode } from '@/lib/extract-error-code'
import type { PlaylistVideoResponse } from '@shared/schemas/playlist.schema'
import { Dialog } from '@/components/ui/dialog/Dialog'
import { Input } from '@/components/ui/input/Input'
import { Checkbox } from '@/components/ui/checkbox/Checkbox'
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

          if (subscribeChecked && data.video.channelYoutubeId) {
            createChannel(
              { input: data.video.channelYoutubeId, categoryIds: [] },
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
    <Dialog
      title={t('addExternalVideoDialog.title')}
      ariaLabel={t('addExternalVideoDialog.ariaLabel', { playlistName })}
      onClose={onClose}
      dialogClassName={styles.narrowDialog}
      buttons={[
        { label: t('common.close'), onClick: onClose, variant: 'ghost' },
        {
          label: isPending ? t('common.adding') : t('common.add'),
          variant: 'primary',
          type: 'submit',
          form: 'add-external-video-form',
          disabled: !input.trim() || isPending,
        },
      ]}
    >
      <form id="add-external-video-form" onSubmit={handleSubmit}>
        <Input
          id="youtube-url"
          label={t('addExternalVideoDialog.label')}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          bg="var(--bg-elevated)"
          autoFocus
        />
        <div className={styles.hint}>{t('addExternalVideoDialog.hint')}</div>

        <Checkbox
          id="subscribe-checkbox"
          checked={subscribeChecked}
          onChange={(e) => setSubscribeChecked(e.target.checked)}
          label={t('addExternalVideoDialog.subscribeCheckbox')}
          containerClassName={styles.checkboxLabel}
        />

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
      </form>
    </Dialog>
  )
}
