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
  stepRate: (direction: 1 | -1) => void
}

function isTypingTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement
  const tag = element.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || element.isContentEditable
}

function rateDirection(e: KeyboardEvent): 1 | -1 | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null
  if (e.key === '>' || (e.shiftKey && e.key === '.')) return 1
  if (e.key === '<' || (e.shiftKey && e.key === ',')) return -1
  return null
}

export function usePlayerKeyboard({
  playerState,
  showCloseConfirm,
  setShowCloseConfirm,
  handleClose,
  handleMinimize,
  handleFullscreen,
  stepRate,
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
      if (e.key === 'i' && !e.defaultPrevented && !isTypingTarget(e.target)) {
        if (playerState === PLAYER_STATE.FULLSCREEN) handleMinimize()
        else if (playerState === PLAYER_STATE.MINI) handleFullscreen()
      }
      const direction = rateDirection(e)
      if (direction && !e.defaultPrevented && !isTypingTarget(e.target)) stepRate(direction)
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
    stepRate,
  ])
}
