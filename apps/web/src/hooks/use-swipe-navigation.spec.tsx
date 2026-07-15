import { act, render, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useSwipeNavigation } from '@/hooks/use-swipe-navigation'

function touchEvent(type: string, x: number, y: number) {
  const event = new Event(type, { bubbles: true })
  const list = [{ clientX: x, clientY: y }]
  Object.defineProperty(event, 'touches', { value: list })
  Object.defineProperty(event, 'changedTouches', { value: list })
  return event
}

function swipe(fromX: number, toX: number, y = 200, targetSetup?: () => Element) {
  act(() => {
    const startEvent = touchEvent('touchstart', fromX, y)
    if (targetSetup) {
      Object.defineProperty(startEvent, 'target', { value: targetSetup() })
    }
    window.dispatchEvent(startEvent)
    window.dispatchEvent(touchEvent('touchend', toX, y))
  })
}

describe('useSwipeNavigation', () => {
  it('fires "left" when swiping left past the threshold', () => {
    const onSwipe = vi.fn()
    renderHook(() => useSwipeNavigation(onSwipe, { threshold: 60 }))
    swipe(300, 200)
    expect(onSwipe).toHaveBeenCalledWith('left')
  })

  it('fires "right" when swiping right past the threshold', () => {
    const onSwipe = vi.fn()
    renderHook(() => useSwipeNavigation(onSwipe, { threshold: 60 }))
    swipe(100, 250)
    expect(onSwipe).toHaveBeenCalledWith('right')
  })

  it('ignores swipes below the threshold', () => {
    const onSwipe = vi.fn()
    renderHook(() => useSwipeNavigation(onSwipe, { threshold: 60 }))
    swipe(200, 180)
    expect(onSwipe).not.toHaveBeenCalled()
  })

  it('ignores mostly-vertical swipes', () => {
    const onSwipe = vi.fn()
    renderHook(() => useSwipeNavigation(onSwipe, { threshold: 60 }))
    act(() => {
      window.dispatchEvent(touchEvent('touchstart', 200, 100))
      window.dispatchEvent(touchEvent('touchend', 260, 400))
    })
    expect(onSwipe).not.toHaveBeenCalled()
  })

  it('ignores swipes starting inside a horizontally scrollable region', () => {
    const onSwipe = vi.fn()
    const { getByTestId } = render(<div data-hscroll="true" data-testid="strip" />)
    renderHook(() => useSwipeNavigation(onSwipe, { threshold: 60 }))
    swipe(300, 100, 200, () => getByTestId('strip'))
    expect(onSwipe).not.toHaveBeenCalled()
  })

  it('ignores swipes starting inside a no-swipe region (e.g. the draggable player)', () => {
    const onSwipe = vi.fn()
    const { getByTestId } = render(<div data-no-swipe data-testid="player" />)
    renderHook(() => useSwipeNavigation(onSwipe, { threshold: 60 }))
    swipe(300, 100, 200, () => getByTestId('player'))
    expect(onSwipe).not.toHaveBeenCalled()
  })

  it('does nothing when disabled', () => {
    const onSwipe = vi.fn()
    renderHook(() => useSwipeNavigation(onSwipe, { enabled: false, threshold: 60 }))
    swipe(300, 100)
    expect(onSwipe).not.toHaveBeenCalled()
  })
})
