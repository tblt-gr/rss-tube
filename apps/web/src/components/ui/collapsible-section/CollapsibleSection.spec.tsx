import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CollapsibleSection } from './CollapsibleSection'

describe('CollapsibleSection', () => {
  it('renders the title as plain text when onTitleClick is not provided', () => {
    render(<CollapsibleSection title="My Section">Body</CollapsibleSection>)
    expect(screen.getByText('My Section').tagName).toBe('SPAN')
  })

  it('renders the title as a button and calls onTitleClick when provided', async () => {
    const user = userEvent.setup()
    const onTitleClick = vi.fn()
    render(
      <CollapsibleSection title="My Playlist" onTitleClick={onTitleClick}>
        Body
      </CollapsibleSection>,
    )
    const titleButton = screen.getByRole('button', { name: 'My Playlist' })
    await user.click(titleButton)
    expect(onTitleClick).toHaveBeenCalledTimes(1)
  })

  it('uses titleAriaLabel over the visible title text when provided', () => {
    render(
      <CollapsibleSection
        title="My Playlist"
        onTitleClick={vi.fn()}
        titleAriaLabel="Go to playlist My Playlist"
      >
        Body
      </CollapsibleSection>,
    )
    expect(screen.getByRole('button', { name: 'Go to playlist My Playlist' })).toBeInTheDocument()
  })

  it('does not toggle expansion when the title button is clicked', async () => {
    const user = userEvent.setup()
    render(
      <CollapsibleSection title="My Playlist" onTitleClick={vi.fn()}>
        Body content
      </CollapsibleSection>,
    )
    await user.click(screen.getByRole('button', { name: 'My Playlist' }))
    expect(screen.getByText('Body content')).toBeVisible()
  })
})
