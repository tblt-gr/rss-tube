import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastContainer } from '@/components/ui/toast/container/ToastContainer'
import { useToastStore } from '@/stores/toast-store'

vi.mock('@/stores/toast-store', () => ({
  useToastStore: vi.fn(),
}))

const mockDismiss = vi.fn()

describe('ToastContainer', () => {
  beforeEach(() => {
    vi.mocked(useToastStore).mockReturnValue({
      toasts: [],
      push: vi.fn(),
      dismiss: mockDismiss,
    })
  })

  it('renders nothing when there are no toasts', () => {
    render(<ToastContainer />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('renders a toast message when there is one toast', () => {
    vi.mocked(useToastStore).mockReturnValue({
      toasts: [{ id: 'toast-1', message: 'Hello', type: 'success', isExiting: false }],
      push: vi.fn(),
      dismiss: mockDismiss,
    })

    render(<ToastContainer />)
    expect(screen.getByText('Hello')).toBeInTheDocument()
  })

  it('renders multiple toasts', () => {
    vi.mocked(useToastStore).mockReturnValue({
      toasts: [
        { id: 'toast-1', message: 'First', type: 'success', isExiting: false },
        { id: 'toast-2', message: 'Second', type: 'error', isExiting: false },
      ],
      push: vi.fn(),
      dismiss: mockDismiss,
    })

    render(<ToastContainer />)
    expect(screen.getByText('First')).toBeInTheDocument()
    expect(screen.getByText('Second')).toBeInTheDocument()
  })
})
