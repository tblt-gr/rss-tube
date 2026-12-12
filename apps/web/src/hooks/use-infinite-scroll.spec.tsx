import { render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useInfiniteScroll } from '@/hooks/use-infinite-scroll'

type IntersectionCallback = IntersectionObserverCallback

function InfiniteScrollProbe({
  fetchNextPage,
  hasNextPage = true,
  isFetchingNextPage = false,
}: {
  fetchNextPage: () => void
  hasNextPage?: boolean
  isFetchingNextPage?: boolean
}) {
  const sentinelRef = useInfiniteScroll(fetchNextPage, hasNextPage, isFetchingNextPage)
  return <div ref={sentinelRef} data-testid="sentinel" />
}

describe('useInfiniteScroll', () => {
  const originalIntersectionObserver = window.IntersectionObserver
  const originalInnerHeight = window.innerHeight

  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    window.IntersectionObserver = originalIntersectionObserver
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      value: originalInnerHeight,
    })
  })

  it('fetches the next page when the sentinel intersects', () => {
    const fetchNextPage = vi.fn()
    let callback: IntersectionCallback = () => undefined
    const observe = vi.fn()
    const disconnect = vi.fn()

    class MockIntersectionObserver implements IntersectionObserver {
      readonly root = null
      readonly rootMargin = ''
      readonly scrollMargin = ''
      readonly thresholds = [0.1]

      constructor(cb: IntersectionCallback) {
        callback = cb
      }

      observe = observe
      disconnect = disconnect
      takeRecords = () => []
      unobserve = vi.fn()
    }

    window.IntersectionObserver = MockIntersectionObserver

    const { getByTestId } = render(<InfiniteScrollProbe fetchNextPage={fetchNextPage} />)

    expect(observe).toHaveBeenCalledWith(getByTestId('sentinel'))

    callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver)

    expect(fetchNextPage).toHaveBeenCalledOnce()
  })

  it('falls back to scroll detection when IntersectionObserver is unavailable', () => {
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0)
      return 0
    })
    const fetchNextPage = vi.fn()
    window.IntersectionObserver = undefined as unknown as typeof IntersectionObserver
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 600 })

    const { getByTestId } = render(<InfiniteScrollProbe fetchNextPage={fetchNextPage} />)
    vi.spyOn(getByTestId('sentinel'), 'getBoundingClientRect').mockReturnValue({
      top: 590,
      bottom: 610,
      left: 0,
      right: 0,
      width: 0,
      height: 20,
      x: 0,
      y: 590,
      toJSON: () => ({}),
    })

    window.dispatchEvent(new Event('scroll'))

    expect(fetchNextPage).toHaveBeenCalledOnce()
  })
})
