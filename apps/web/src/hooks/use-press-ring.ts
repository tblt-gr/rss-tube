import { useCallback, type MouseEvent } from 'react'

const PRESS_RING_CLASS = 'press-ring-active'

export function usePressRing() {
  return useCallback((event: MouseEvent<HTMLElement>) => {
    const element = (event.target as HTMLElement | null)?.closest('button')
    if (!element) return
    element.classList.remove(PRESS_RING_CLASS)
    void element.offsetWidth
    element.classList.add(PRESS_RING_CLASS)
    element.addEventListener('animationend', () => element.classList.remove(PRESS_RING_CLASS), {
      once: true,
    })
  }, [])
}
