import { useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlayerStore } from '@/stores/playerStore'
import { MiniPlayer } from './mini-player'
import { FullscreenPlayer } from './fullscreen-player'

export function Player() {
  const { t } = useTranslation()
  const currentVideo = usePlayerStore((s) => s.currentVideo)
  const playerState = usePlayerStore((s) => s.playerState)
  const queue = usePlayerStore((s) => s.queue)
  const currentPosition = usePlayerStore((s) => s.currentPosition)
  const setPlayerState = usePlayerStore((s) => s.setPlayerState)
  const close = usePlayerStore((s) => s.close)
  const playNext = usePlayerStore((s) => s.playNext)

  const handleClose = useCallback(() => {
    if (queue.length > 1) {
      if (!window.confirm(t('player.closeConfirm'))) return
    }
    close()
  }, [queue.length, close, t])

  const handleFullscreen = useCallback(() => setPlayerState('fullscreen'), [setPlayerState])
  const handleMinimize = useCallback(() => setPlayerState('mini'), [setPlayerState])

  useEffect(() => {
    if (playerState === 'hidden') return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [playerState, handleClose])

  if (!currentVideo || playerState === 'hidden') return null

  if (playerState === 'fullscreen') {
    return (
      <FullscreenPlayer
        video={currentVideo}
        onClose={handleClose}
        onMinimize={handleMinimize}
        onEnd={playNext}
      />
    )
  }

  return (
    <MiniPlayer
      video={currentVideo}
      queueSize={queue.length}
      queuePosition={currentPosition}
      onClose={handleClose}
      onFullscreen={handleFullscreen}
      onEnd={playNext}
    />
  )
}
