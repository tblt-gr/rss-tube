import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ContextMenu } from './ContextMenu'

describe('ContextMenu', () => {
  it('renders separators with menu separator semantics', () => {
    const anchor = document.createElement('button')
    document.body.appendChild(anchor)

    render(
      <ContextMenu
        anchor={anchor}
        onClose={vi.fn()}
        items={[
          { icon: null, label: 'First action', onClick: vi.fn() },
          { separator: true },
          { icon: null, label: 'Second action', onClick: vi.fn() },
        ]}
      />,
    )

    expect(screen.getByRole('separator')).toBeInTheDocument()
    anchor.remove()
  })
})
