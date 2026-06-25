import { useEffect } from 'react'
import { PLAYER_STATE } from '@/stores/player-store'
import type { PlayerState } from '@/stores/player-store'

interface UsePlayerKeyboardOptions {
  playerState: PlayerState
  showCloseConfirm: boolean
  setShowCloseConfirm: (open: boolean) => void
  handleClose: () => void
  handleMinimize: () => void
  handleFullscreen: () => void
}

export function usePlayerKeyboard({
  playerState,
  showCloseConfirm,
  setShowCloseConfirm,
  handleClose,
  handleMinimize,
  handleFullscreen,
}: UsePlayerKeyboardOptions) {
  useEffect(() => {
    if (playerState === PLAYER_STATE.HIDDEN) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        if (showCloseConfirm) {
          setShowCloseConfirm(false)
          return
        }
        if (playerState === PLAYER_STATE.FULLSCREEN) handleMinimize()
        else handleClose()
      }
      if (e.key === 'i' && !e.defaultPrevented) {
        const tag = (e.target as HTMLElement).tagName
        if (
          tag !== 'INPUT' &&
          tag !== 'TEXTAREA' &&
          tag !== 'SELECT' &&
          !(e.target as HTMLElement).isContentEditable
        ) {
          if (playerState === PLAYER_STATE.FULLSCREEN) handleMinimize()
          else if (playerState === PLAYER_STATE.MINI) handleFullscreen()
        }
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [
    playerState,
    showCloseConfirm,
    setShowCloseConfirm,
    handleClose,
    handleMinimize,
    handleFullscreen,
  ])
}
