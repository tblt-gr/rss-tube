import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ToastItem } from '@/components/ui/toast/item/ToastItem'
import type { Toast } from '@/stores/toast-store'

const successToast: Toast = {
  id: 'toast-1',
  message: 'Video added',
  type: 'success',
  isExiting: false,
}

const errorToast: Toast = {
  id: 'toast-2',
  message: 'Something failed',
  type: 'error',
  isExiting: false,
}

describe('ToastItem', () => {
  it('renders the toast message', () => {
    render(<ToastItem toast={successToast} onDismiss={vi.fn()} />)
    expect(screen.getByText('Video added')).toBeInTheDocument()
  })

  it('renders the close button with accessible label', () => {
    render(<ToastItem toast={successToast} onDismiss={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'common.close' })).toBeInTheDocument()
  })

  it('calls onDismiss with toast id when close button is clicked', async () => {
    const user = userEvent.setup()
    const onDismiss = vi.fn()
    render(<ToastItem toast={successToast} onDismiss={onDismiss} />)

    await user.click(screen.getByRole('button', { name: 'common.close' }))

    expect(onDismiss).toHaveBeenCalledWith('toast-1')
  })

  it('renders a custom action and dismisses after it is clicked', async () => {
    const user = userEvent.setup()
    const onDismiss = vi.fn()
    const onClick = vi.fn()
    render(
      <ToastItem
        toast={{ ...successToast, action: { label: 'toast.undo', onClick } }}
        onDismiss={onDismiss}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'toast.undo' }))

    expect(onClick).toHaveBeenCalled()
    expect(onDismiss).toHaveBeenCalledWith('toast-1')
  })

  it('applies error data attribute for error type toasts', () => {
    const { container } = render(<ToastItem toast={errorToast} onDismiss={vi.fn()} />)
    const toastEl = container.firstChild as HTMLElement
    expect(toastEl).toHaveAttribute('data-type', 'error')
  })

  it('applies isExiting data attribute when toast is exiting', () => {
    const exitingToast: Toast = { ...successToast, isExiting: true }
    const { container } = render(<ToastItem toast={exitingToast} onDismiss={vi.fn()} />)
    const toastEl = container.firstChild as HTMLElement
    expect(toastEl).toHaveAttribute('data-exiting', 'true')
  })
})
