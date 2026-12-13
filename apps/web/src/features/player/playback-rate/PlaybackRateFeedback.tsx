import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { formatPlaybackRate } from '@/lib/playback-rate'
import { usePlayerStore } from '@/stores/player-store'
import styles from './PlaybackRate.module.css'

const FEEDBACK_DURATION_MS = 1500

export function PlaybackRateFeedback() {
  const { t } = useTranslation()
  const notice = usePlayerStore((s) => s.playbackRateNotice)
  const clearNotice = usePlayerStore((s) => s.clearPlaybackRateNotice)

  useEffect(() => {
    if (!notice) return
    const timeout = setTimeout(clearNotice, FEEDBACK_DURATION_MS)
    return () => clearTimeout(timeout)
  }, [notice, clearNotice])

  return (
    <div className={styles.feedback} role="status">
      {notice && (
        <span className={styles.feedbackText}>
          {t('player.playbackSpeed.feedback', { rate: formatPlaybackRate(notice.rate) })}
        </span>
      )}
    </div>
  )
}
