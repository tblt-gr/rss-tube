import { useEffect, useRef } from 'react'

export function useInfiniteScroll(
  fetchNextPage: () => void,
  hasNextPage: boolean,
  isFetchingNextPage: boolean,
) {
  const sentinelRef = useRef<HTMLDivElement>(null)
  const isFetchingRef = useRef(isFetchingNextPage)
  isFetchingRef.current = isFetchingNextPage

  useEffect(() => {
    if (!hasNextPage) return

    if (typeof IntersectionObserver === 'undefined') {
      let rafId: ReturnType<typeof requestAnimationFrame> | undefined

      const checkVisibility = () => {
        const el = sentinelRef.current
        if (!el || isFetchingRef.current) return
        if (el.getBoundingClientRect().top <= window.innerHeight) fetchNextPage()
      }

      const onEvent = () => {
        if (isFetchingRef.current || rafId !== undefined) return
        rafId = requestAnimationFrame(() => {
          rafId = undefined
          checkVisibility()
        })
      }

      window.addEventListener('scroll', onEvent, { passive: true })
      window.addEventListener('resize', onEvent, { passive: true })

      return () => {
        window.removeEventListener('scroll', onEvent)
        window.removeEventListener('resize', onEvent)
        if (rafId !== undefined) cancelAnimationFrame(rafId)
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !isFetchingRef.current) fetchNextPage()
      },
      { threshold: 0.1 },
    )
    const el = sentinelRef.current
    if (el) observer.observe(el)

    return () => observer.disconnect()
  }, [fetchNextPage, hasNextPage])

  return sentinelRef
}
