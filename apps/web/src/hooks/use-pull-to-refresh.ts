import { useCallback, useEffect, useRef, useState } from 'react'

interface Options {
  onRefresh: () => Promise<unknown> | unknown
  enabled?: boolean
  threshold?: number
  resistance?: number
}

export function usePullToRefresh({
  onRefresh,
  enabled = true,
  threshold = 70,
  resistance = 0.5,
}: Options) {
  const [pullDistance, setPullDistance] = useState(0)
  const [isRefreshing, setIsRefreshing] = useState(false)

  const startY = useRef<number | null>(null)
  const distance = useRef(0)
  const refreshing = useRef(false)

  const setDistance = useCallback((value: number) => {
    distance.current = value
    setPullDistance(value)
  }, [])

  useEffect(() => {
    if (!enabled) {
      setDistance(0)
      return
    }

    const onTouchStart = (e: TouchEvent) => {
      if (refreshing.current || window.scrollY > 0) {
        startY.current = null
        return
      }
      startY.current = e.touches[0]?.clientY ?? null
    }

    const onTouchMove = (e: TouchEvent) => {
      if (startY.current == null) return
      if (window.scrollY > 0) {
        startY.current = null
        setDistance(0)
        return
      }
      const delta = (e.touches[0]?.clientY ?? 0) - startY.current
      if (delta <= 0) {
        setDistance(0)
        return
      }
      setDistance(Math.min(delta * resistance, threshold * 1.5))
    }

    const onTouchEnd = async () => {
      if (startY.current == null) return
      const shouldRefresh = distance.current >= threshold
      startY.current = null
      if (!shouldRefresh) {
        setDistance(0)
        return
      }
      refreshing.current = true
      setIsRefreshing(true)
      setDistance(threshold)
      try {
        await onRefresh()
      } finally {
        refreshing.current = false
        setIsRefreshing(false)
        setDistance(0)
      }
    }

    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: true })
    window.addEventListener('touchend', onTouchEnd)
    window.addEventListener('touchcancel', onTouchEnd)
    return () => {
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('touchcancel', onTouchEnd)
    }
  }, [enabled, threshold, resistance, onRefresh, setDistance])

  return { pullDistance, isRefreshing }
}
