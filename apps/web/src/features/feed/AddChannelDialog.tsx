import { useState } from 'react'
import { useCreateChannel } from '@/api/channels'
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
  const [input, setInput] = useState('')
  const { mutate, isPending, error } = useCreateChannel()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const rssUrl = toRssUrl(input)
    mutate(
      { rssUrl },
      {
        onSuccess: () => onClose(),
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
        <div className={styles.title}>Ajouter une chaîne</div>
        <label className={styles.label} htmlFor="channel-url">
          URL de la chaîne ou ID
        </label>
        <input
          id="channel-url"
          className={styles.input}
          type="text"
          placeholder="https://www.youtube.com/channel/UC... ou UC..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          autoFocus
        />
        <div className={styles.hint}>
          URL YouTube, ID de chaîne (UC...) ou URL RSS directe
        </div>
        {error && <div className={styles.error}>{error.message}</div>}
        <div className={styles.actions}>
          <button type="button" className={styles.cancelButton} onClick={onClose}>
            Annuler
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
