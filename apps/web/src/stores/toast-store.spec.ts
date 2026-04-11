import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { act } from '@testing-library/react'
import { useToastStore } from './toast-store'

describe('useToastStore', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useToastStore.setState({ toasts: [] })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('push adds a toast with isExiting false', () => {
    act(() => {
      useToastStore.getState().push('Hello world')
    })

    const { toasts } = useToastStore.getState()
    expect(toasts).toHaveLength(1)
    expect(toasts[0].message).toBe('Hello world')
    expect(toasts[0].type).toBe('success')
    expect(toasts[0].isExiting).toBe(false)
    expect(toasts[0].id).toBeDefined()
  })

  it('push with error type sets type to error', () => {
    act(() => {
      useToastStore.getState().push('Something failed', 'error')
    })

    const { toasts } = useToastStore.getState()
    expect(toasts[0].type).toBe('error')
  })

  it('push generates unique ids for multiple toasts', () => {
    act(() => {
      useToastStore.getState().push('First')
      useToastStore.getState().push('Second')
    })

    const { toasts } = useToastStore.getState()
    expect(toasts).toHaveLength(2)
    expect(toasts[0].id).not.toBe(toasts[1].id)
  })

  it('push sets isExiting to true after 4300ms', () => {
    act(() => {
      useToastStore.getState().push('Auto dismiss')
    })

    const id = useToastStore.getState().toasts[0].id

    act(() => {
      vi.advanceTimersByTime(4299)
    })
    expect(useToastStore.getState().toasts.find((t) => t.id === id)?.isExiting).toBe(false)

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(useToastStore.getState().toasts.find((t) => t.id === id)?.isExiting).toBe(true)
  })

  it('push removes toast after 4300ms + 355ms', () => {
    act(() => {
      useToastStore.getState().push('Auto dismiss')
    })

    act(() => {
      vi.advanceTimersByTime(4300 + 354)
    })
    expect(useToastStore.getState().toasts).toHaveLength(1)

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(useToastStore.getState().toasts).toHaveLength(0)
  })

  it('dismiss sets isExiting to true immediately', () => {
    act(() => {
      useToastStore.getState().push('Dismiss me')
    })

    const id = useToastStore.getState().toasts[0].id

    act(() => {
      useToastStore.getState().dismiss(id)
    })

    expect(useToastStore.getState().toasts.find((t) => t.id === id)?.isExiting).toBe(true)
  })

  it('dismiss removes toast after 355ms', () => {
    act(() => {
      useToastStore.getState().push('Dismiss me')
    })

    const id = useToastStore.getState().toasts[0].id

    act(() => {
      useToastStore.getState().dismiss(id)
    })

    act(() => {
      vi.advanceTimersByTime(354)
    })
    expect(useToastStore.getState().toasts).toHaveLength(1)

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(useToastStore.getState().toasts).toHaveLength(0)
  })

  it('dismiss before auto-dismiss cancels the auto-dismiss timer', () => {
    act(() => {
      useToastStore.getState().push('Early dismiss')
    })

    const id = useToastStore.getState().toasts[0].id

    // Manually dismiss before the 4300ms auto-dismiss fires
    act(() => {
      useToastStore.getState().dismiss(id)
    })

    // Complete the dismiss animation
    act(() => {
      vi.advanceTimersByTime(355)
    })
    expect(useToastStore.getState().toasts).toHaveLength(0)

    // Advance past original auto-dismiss time — should not re-add or error
    act(() => {
      vi.advanceTimersByTime(4300)
    })
    expect(useToastStore.getState().toasts).toHaveLength(0)
  })
})
