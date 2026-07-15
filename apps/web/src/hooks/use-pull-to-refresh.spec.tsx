import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh'

function touchEvent(type: string, clientY: number) {
  const event = new Event(type, { bubbles: true })
  Object.defineProperty(event, 'touches', { value: [{ clientY }] })
  return event
}

function pull(from: number, to: number) {
  act(() => {
    window.dispatchEvent(touchEvent('touchstart', from))
    window.dispatchEvent(touchEvent('touchmove', to))
  })
}

async function endPull(to: number) {
  await act(async () => {
    window.dispatchEvent(touchEvent('touchend', to))
  })
}

afterEach(() => {
  window.scrollY = 0
})

describe('usePullToRefresh', () => {
  it('triggers refresh when pulled down past the threshold at scrollY 0', async () => {
    const onRefresh = vi.fn().mockResolvedValue(undefined)
    renderHook(() => usePullToRefresh({ onRefresh, threshold: 70, resistance: 1 }))

    pull(0, 100)
    await endPull(100)

    expect(onRefresh).toHaveBeenCalledTimes(1)
  })

  it('does not trigger refresh when the pull is below the threshold', async () => {
    const onRefresh = vi.fn().mockResolvedValue(undefined)
    renderHook(() => usePullToRefresh({ onRefresh, threshold: 70, resistance: 1 }))

    pull(0, 30)
    await endPull(30)

    expect(onRefresh).not.toHaveBeenCalled()
  })

  it('does not trigger refresh when the page is scrolled down', async () => {
    const onRefresh = vi.fn().mockResolvedValue(undefined)
    renderHook(() => usePullToRefresh({ onRefresh, threshold: 70, resistance: 1 }))
    window.scrollY = 200

    pull(0, 200)
    await endPull(200)

    expect(onRefresh).not.toHaveBeenCalled()
  })

  it('exposes the refreshing state during the refetch', async () => {
    let resolve: () => void = () => {}
    const onRefresh = vi.fn(() => new Promise<void>((r) => (resolve = r)))
    const { result } = renderHook(() =>
      usePullToRefresh({ onRefresh, threshold: 70, resistance: 1 }),
    )

    pull(0, 100)
    await endPull(100)

    expect(result.current.isRefreshing).toBe(true)

    await act(async () => {
      resolve()
    })

    expect(result.current.isRefreshing).toBe(false)
  })

  it('does nothing when disabled', async () => {
    const onRefresh = vi.fn().mockResolvedValue(undefined)
    renderHook(() => usePullToRefresh({ onRefresh, enabled: false, threshold: 70, resistance: 1 }))

    pull(0, 100)
    await endPull(100)

    expect(onRefresh).not.toHaveBeenCalled()
  })
})
