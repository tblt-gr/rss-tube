import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Dialog } from '@/components/ui/dialog/Dialog'

describe('Dialog', () => {
  it('keeps overlay clicks disabled when requested', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()

    render(
      <Dialog title="Delete filter" onClose={onClose} disableOverlayClose>
        <p>Confirm deletion</p>
      </Dialog>,
    )

    await user.click(screen.getByText('Delete filter').parentElement!.parentElement!)

    expect(onClose).not.toHaveBeenCalled()
  })

  it('applies a dialog-specific class name to the dialog element', () => {
    render(<Dialog title="Custom dialog" onClose={vi.fn()} dialogClassName="custom-dialog" />)

    expect(screen.getByRole('dialog', { name: 'Custom dialog' })).toHaveClass('custom-dialog')
  })
})
