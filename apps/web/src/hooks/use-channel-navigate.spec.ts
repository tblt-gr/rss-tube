import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useChannelNavigate } from '@/hooks/use-channel-navigate'
import { PLAYER_STATE, usePlayerStore } from '@/stores/player-store'

const mockNavigate = vi.fn()

vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
}))

beforeEach(() => {
  mockNavigate.mockReset()
  usePlayerStore.setState({ playerState: PLAYER_STATE.HIDDEN, isMinimizing: false })
})

describe('useChannelNavigate', () => {
  it('navigates to channel page when player is not fullscreen', () => {
    usePlayerStore.setState({ playerState: PLAYER_STATE.MINI })
    const { result } = renderHook(() => useChannelNavigate())

    act(() => result.current('UCtest123'))

    expect(mockNavigate).toHaveBeenCalledWith('/channel/UCtest123')
    expect(usePlayerStore.getState().isMinimizing).toBe(false)
  })

  it('minimizes player before navigating when player is fullscreen', () => {
    usePlayerStore.setState({ playerState: PLAYER_STATE.FULLSCREEN })
    const { result } = renderHook(() => useChannelNavigate())

    act(() => result.current('UCtest123'))

    expect(usePlayerStore.getState().isMinimizing).toBe(true)
    expect(mockNavigate).toHaveBeenCalledWith('/channel/UCtest123')
  })

  it('navigates when player is hidden', () => {
    usePlayerStore.setState({ playerState: PLAYER_STATE.HIDDEN })
    const { result } = renderHook(() => useChannelNavigate())

    act(() => result.current('UCtest123'))

    expect(mockNavigate).toHaveBeenCalledWith('/channel/UCtest123')
    expect(usePlayerStore.getState().isMinimizing).toBe(false)
  })
})
