import { useTranslation } from 'react-i18next'
import { Equalizer } from '@/features/player/equalizer/Equalizer'
import styles from './NowPlayingOverlay.module.css'

interface NowPlayingOverlayProps {
  isPlaying: boolean
}

export function NowPlayingOverlay({ isPlaying }: NowPlayingOverlayProps) {
  const { t } = useTranslation()

  return (
    <>
      <span className={styles.overlay}>{t('player.nowPlaying')}</span>
      <span className={styles.equalizerWrapper} aria-hidden="true">
        <Equalizer isPlaying={isPlaying} />
      </span>
    </>
  )
}
