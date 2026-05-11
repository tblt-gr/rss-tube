import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ContextMenu, type ContextMenuEntry } from './ContextMenu'

function renderMenu(items: ContextMenuEntry[]) {
  const anchor = document.createElement('button')
  anchor.textContent = 'Open menu'
  document.body.append(anchor)

  const onClose = vi.fn()
  render(<ContextMenu anchor={anchor} items={items} label="Sort videos" onClose={onClose} />)

  return { anchor, onClose }
}

describe('ContextMenu', () => {
  it('renders a labelled menu with radio items', () => {
    renderMenu([
      {
        label: 'Newest first',
        role: 'menuitemradio',
        checked: true,
        onClick: vi.fn(),
      },
      {
        label: 'Oldest first',
        role: 'menuitemradio',
        checked: false,
        onClick: vi.fn(),
      },
    ])

    expect(screen.getByRole('menu', { name: 'Sort videos' })).toBeInTheDocument()
    expect(screen.getByRole('menuitemradio', { name: 'Newest first' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(screen.getByRole('menuitemradio', { name: 'Oldest first' })).toHaveAttribute(
      'aria-checked',
      'false',
    )
  })

  it('closes and restores focus to the anchor when an item is selected', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    const { anchor, onClose } = renderMenu([{ label: 'Select', onClick }])

    await user.click(screen.getByRole('menuitem', { name: 'Select' }))

    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(anchor).toHaveFocus()
  })
})
