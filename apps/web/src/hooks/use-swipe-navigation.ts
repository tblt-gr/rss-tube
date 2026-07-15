import { useEffect, useRef } from 'react'

export type SwipeDirection = 'left' | 'right'

interface Options {
  enabled?: boolean
  threshold?: number
}

export function useSwipeNavigation(
  onSwipe: (direction: SwipeDirection) => void,
  { enabled = true, threshold = 60 }: Options = {},
) {
  const start = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    if (!enabled) return

    const onTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0]
      if (!touch) {
        start.current = null
        return
      }
      const target = e.target as Element | null
      if (
        target &&
        typeof target.closest === 'function' &&
        target.closest('[data-hscroll], [data-no-swipe]')
      ) {
        start.current = null
        return
      }
      start.current = { x: touch.clientX, y: touch.clientY }
    }

    const onTouchEnd = (e: TouchEvent) => {
      if (start.current == null) return
      const touch = e.changedTouches[0]
      if (!touch) {
        start.current = null
        return
      }
      const dx = touch.clientX - start.current.x
      const dy = touch.clientY - start.current.y
      start.current = null
      if (Math.abs(dx) < threshold || Math.abs(dx) <= Math.abs(dy)) return
      onSwipe(dx < 0 ? 'left' : 'right')
    }

    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    return () => {
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchend', onTouchEnd)
    }
  }, [enabled, threshold, onSwipe])
}
