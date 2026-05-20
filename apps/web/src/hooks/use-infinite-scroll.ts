import { useEffect, useRef } from 'react'

export function useInfiniteScroll(
  fetchNextPage: () => void,
  hasNextPage: boolean,
  isFetchingNextPage: boolean,
) {
  const sentinelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!hasNextPage || isFetchingNextPage) return

    if (typeof IntersectionObserver === 'undefined') {
      let rafId: ReturnType<typeof requestAnimationFrame> | undefined

      const checkVisibility = () => {
        const el = sentinelRef.current
        if (!el) return
        if (el.getBoundingClientRect().top <= window.innerHeight) fetchNextPage()
      }

      const onEvent = () => {
        if (rafId !== undefined) return
        rafId = requestAnimationFrame(() => {
          rafId = undefined
          checkVisibility()
        })
      }

      window.addEventListener('scroll', onEvent, { passive: true })
      window.addEventListener('resize', onEvent, { passive: true })
      checkVisibility()

      return () => {
        window.removeEventListener('scroll', onEvent)
        window.removeEventListener('resize', onEvent)
        if (rafId !== undefined) cancelAnimationFrame(rafId)
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) fetchNextPage()
      },
      { threshold: 0.1 },
    )
    const el = sentinelRef.current
    if (el) observer.observe(el)

    return () => observer.disconnect()
  }, [fetchNextPage, hasNextPage, isFetchingNextPage])

  return sentinelRef
}
