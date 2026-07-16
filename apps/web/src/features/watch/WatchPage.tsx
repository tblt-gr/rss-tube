import { useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useExternalVideo } from '@/api/videos'
import { usePlayerStore } from '@/stores/player-store'
import { useToastStore } from '@/stores/toast-store'
import styles from './WatchPage.module.css'

export function WatchPage() {
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const youtubeId = searchParams.get('v')
  const playExternal = usePlayerStore((s) => s.playExternal)
  const push = useToastStore((s) => s.push)
  const handledRef = useRef(false)

  const { data, error, isError } = useExternalVideo(youtubeId)

  useEffect(() => {
    if (handledRef.current) return
    if (!youtubeId) {
      handledRef.current = true
      navigate('/', { replace: true })
    }
  }, [youtubeId, navigate])

  useEffect(() => {
    if (handledRef.current || !data) return
    handledRef.current = true
    playExternal(data)
    navigate('/', { replace: true })
  }, [data, playExternal, navigate])

  useEffect(() => {
    if (handledRef.current || !isError) return
    handledRef.current = true
    push(t('watch.error'), 'error')
    navigate('/', { replace: true })
  }, [isError, error, push, t, navigate])

  return (
    <div className={styles.container} role="status" aria-live="polite">
      <p>{t('watch.loading')}</p>
    </div>
  )
}
