import type React from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Corner } from '@/stores/player-store'

function cornerToStyle(corner: Corner): React.CSSProperties {
  const margin = 'var(--container-margin)'
  const bottomOffset = 'var(--player-mini-bottom)'
  const topOffset = 'calc(var(--header-height) + var(--spacing-lg))'
  switch (corner) {
    case 'bottom-right':
      return { bottom: bottomOffset, right: margin }
    case 'bottom-left':
      return { bottom: bottomOffset, left: margin }
    case 'top-right':
      return { top: topOffset, right: margin }
    case 'top-left':
      return { top: topOffset, left: margin }
  }
}

function isInteractiveTarget(target: Element, boundary: Element): boolean {
  let el: Element | null = target
  while (el && el !== boundary) {
    if (['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA', 'IFRAME'].includes(el.tagName)) return true
    el = el.parentElement
  }
  return false
}

export function useDraggableCorner(
  corner: Corner,
  onCornerChange: (corner: Corner) => void,
  active: boolean,
): {
  style: React.CSSProperties
  onPointerDown: (e: React.PointerEvent) => void
  isDragging: boolean
} {
  const [isDragging, setIsDragging] = useState(false)
  const [isSnapping, setIsSnapping] = useState(false)
  const [transform, setTransform] = useState<{ x: number; y: number } | null>(null)
  const startRef = useRef<{ px: number; py: number } | null>(null)
  const elementRef = useRef<HTMLElement | null>(null)
  const snapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!active || e.button !== 0) return
      if (!e.currentTarget.contains(e.target as Node)) return
      if (isInteractiveTarget(e.target as Element, e.currentTarget)) return
      e.currentTarget.setPointerCapture(e.pointerId)
      elementRef.current = e.currentTarget as HTMLElement
      startRef.current = { px: e.clientX, py: e.clientY }
      setIsDragging(true)
      setIsSnapping(false)
      setTransform({ x: 0, y: 0 })
      if (snapTimerRef.current !== null) clearTimeout(snapTimerRef.current)
    },
    [active],
  )

  useEffect(() => {
    if (!isDragging) return

    const handleMove = (e: PointerEvent) => {
      if (!startRef.current) return
      setTransform({ x: e.clientX - startRef.current.px, y: e.clientY - startRef.current.py })
    }

    const handleUp = () => {
      const el = elementRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      const h = cx > window.innerWidth / 2 ? 'right' : 'left'
      const v = cy > window.innerHeight / 2 ? 'bottom' : 'top'
      const newCorner: Corner = `${v}-${h}`

      setIsDragging(false)
      setTransform(null)
      setIsSnapping(true)
      startRef.current = null
      onCornerChange(newCorner)

      snapTimerRef.current = setTimeout(() => {
        setIsSnapping(false)
        snapTimerRef.current = null
      }, 200)
    }

    const handleCancel = () => {
      setIsDragging(false)
      setTransform(null)
      setIsSnapping(false)
      startRef.current = null
    }

    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
    window.addEventListener('pointercancel', handleCancel)
    return () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
      window.removeEventListener('pointercancel', handleCancel)
    }
  }, [isDragging, onCornerChange])

  useEffect(() => {
    return () => {
      if (snapTimerRef.current !== null) clearTimeout(snapTimerRef.current)
    }
  }, [])

  const baseStyle = cornerToStyle(corner)

  if (!active) {
    return { style: baseStyle, onPointerDown: () => undefined, isDragging: false }
  }

  const style: React.CSSProperties = {
    ...baseStyle,
    ...(transform ? { transform: `translate(${transform.x}px, ${transform.y}px)` } : {}),
    ...(isDragging ? { cursor: 'grabbing', userSelect: 'none', transition: 'none' } : {}),
    ...(isSnapping && !isDragging
      ? { transition: 'top 0.15s, right 0.15s, bottom 0.15s, left 0.15s' }
      : {}),
  }

  return { style, onPointerDown, isDragging }
}
