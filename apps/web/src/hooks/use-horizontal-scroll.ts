import { useCallback, useEffect, useRef, useState } from 'react'

export function useHorizontalScroll(enabled: boolean) {
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const trackRef = useRef<HTMLDivElement | null>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const maxScroll = el.scrollWidth - el.clientWidth
    setCanScrollLeft(el.scrollLeft > 1)
    setCanScrollRight(maxScroll > 1 && el.scrollLeft < maxScroll - 1)
  }, [])

  useEffect(() => {
    if (!enabled) return
    const el = scrollRef.current
    if (!el || typeof ResizeObserver === 'undefined') return

    updateScrollState()
    const observer = new ResizeObserver(updateScrollState)
    observer.observe(el)
    if (trackRef.current) observer.observe(trackRef.current)
    el.addEventListener('scroll', updateScrollState, { passive: true })
    return () => {
      observer.disconnect()
      el.removeEventListener('scroll', updateScrollState)
    }
  }, [enabled, updateScrollState])

  const scrollByPage = useCallback((direction: -1 | 1) => {
    const el = scrollRef.current
    if (!el) return
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: 'smooth' })
  }, [])

  return { scrollRef, trackRef, canScrollLeft, canScrollRight, scrollByPage }
}
