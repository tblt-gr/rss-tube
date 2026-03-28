import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCreateChannel } from '@/api/channels'
import { useToastStore } from '@/stores/toast.store'
import styles from './AddChannelDialog.module.css'

const YOUTUBE_RSS_PREFIX = 'https://www.youtube.com/feeds/videos.xml?channel_id='

function toRssUrl(input: string): string {
  const trimmed = input.trim()

  // Already an RSS URL
  if (trimmed.startsWith('https://www.youtube.com/feeds/videos.xml')) {
    return trimmed
  }

  // YouTube channel URL — extract channel ID
  const channelMatch = trimmed.match(
    /youtube\.com\/channel\/(UC[\w-]+)/,
  )
  if (channelMatch) {
    return `${YOUTUBE_RSS_PREFIX}${channelMatch[1]}`
  }

  // Raw channel ID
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
  const { mutate, isPending, error } = useCreateChannel()
  const push = useToastStore((s) => s.push)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const rssUrl = toRssUrl(input)
    mutate(
      { rssUrl },
      {
        onSuccess: (data) => {
          push(t('toast.channelAdded', { name: data.name }))
          onClose()
        },
      },
    )
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <form
        className={styles.dialog}
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className={styles.title}>{t('addChannelDialog.title')}</div>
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
        {error && <div className={styles.error}>{error.message}</div>}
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
