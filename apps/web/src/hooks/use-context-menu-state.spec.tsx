import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useContextMenuState } from '@/hooks/use-context-menu-state'

describe('useContextMenuState', () => {
  it('opens and closes with anchor and payload', () => {
    const { result } = renderHook(() => useContextMenuState<number>())
    const anchor = document.createElement('button')

    expect(result.current.isOpen).toBe(false)

    act(() => result.current.open(anchor, 42))

    expect(result.current.isOpen).toBe(true)
    expect(result.current.anchor).toBe(anchor)
    expect(result.current.data).toBe(42)

    act(() => result.current.close())

    expect(result.current.isOpen).toBe(false)
    expect(result.current.anchor).toBeNull()
    expect(result.current.data).toBeNull()
  })
})
