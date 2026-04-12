import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '@/lib/api'
import { useCreateChannel } from '@/api/channels'
import { useToastStore } from '@/stores/toast-store'
import { useFocusTrap } from '@/hooks/use-focus-trap'
import styles from './AddChannelDialog.module.css'

const YOUTUBE_RSS_PREFIX = 'https://www.youtube.com/feeds/videos.xml?channel_id='

function toRssUrl(input: string): string {
  const trimmed = input.trim()

  if (trimmed.startsWith('https://www.youtube.com/feeds/videos.xml')) {
    return trimmed
  }

  const channelMatch = trimmed.match(
    /youtube\.com\/channel\/(UC[\w-]+)/,
  )
  if (channelMatch) {
    return `${YOUTUBE_RSS_PREFIX}${channelMatch[1]}`
  }

  if (trimmed.startsWith('UC') && /^UC[\w-]+$/.test(trimmed)) {
    return `${YOUTUBE_RSS_PREFIX}${trimmed}`
  }

  return trimmed
}

interface AddChannelDialogProps {
  onClose: () => void
}

export function AddChannelDialog({ onClose }: AddChannelDialogProps) {
  const { t } = useTranslation()
  const [input, setInput] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const { mutate, isPending } = useCreateChannel()
  const push = useToastStore((s) => s.push)
  const dialogRef = useFocusTrap()

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isPending) onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose, isPending])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)
    const rssUrl = toRssUrl(input)
    mutate(
      { rssUrl },
      {
        onSuccess: (data) => {
          push(t('toast.channelAdded', { name: data.name }))
          onClose()
        },
        onError: (err) => {
          if (err instanceof ApiError && err.status === 409) {
            setErrorMessage(t('addChannelDialog.errorAlreadyExists'))
          } else {
            setErrorMessage(err.message)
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
        aria-labelledby="add-channel-dialog-title"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className={styles.title} id="add-channel-dialog-title">{t('addChannelDialog.title')}</div>
        <label className={styles.label} htmlFor="channel-url">
          {t('addChannelDialog.label')}
        </label>
        <input
          id="channel-url"
          className={styles.input}
          type="text"
          placeholder={t('addChannelDialog.placeholder')}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          autoFocus
        />
        <div className={styles.hint}>
          {t('addChannelDialog.hint')}
        </div>
        {errorMessage && <div className={styles.error}>{errorMessage}</div>}
        <div className={styles.actions}>
          <button type="button" className={styles.cancelButton} onClick={onClose}>
            {t('common.cancel')}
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
