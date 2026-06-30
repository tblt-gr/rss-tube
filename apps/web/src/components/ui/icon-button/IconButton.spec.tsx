import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { IconButton } from '@/components/ui/icon-button/IconButton'

describe('IconButton', () => {
  it('renders with correct aria-label and title', () => {
    render(<IconButton icon="play" label="Play video" />)
    const button = screen.getByRole('button', { name: 'Play video' })
    expect(button).toBeInTheDocument()
    expect(button).toHaveAttribute('title', 'Play video')
  })

  it('renders with custom title', () => {
    render(<IconButton icon="play" label="Play" title="Custom Title" />)
    const button = screen.getByRole('button', { name: 'Play' })
    expect(button).toHaveAttribute('title', 'Custom Title')
  })

  it('is disabled when disabled prop is true', () => {
    render(<IconButton icon="play" label="Play" disabled />)
    const button = screen.getByRole('button', { name: 'Play' })
    expect(button).toBeDisabled()
  })

  it('is disabled when spinning prop is true', () => {
    render(<IconButton icon="play" label="Play" spinning />)
    const button = screen.getByRole('button', { name: 'Play' })
    expect(button).toBeDisabled()
  })

  it('calls onClick when clicked', () => {
    const onClick = vi.fn()
    render(<IconButton icon="play" label="Play" onClick={onClick} />)
    fireEvent.click(screen.getByRole('button', { name: 'Play' }))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('applies variant class', () => {
    const { container } = render(<IconButton icon="play" label="Play" variant="danger" />)
    const button = container.querySelector('button')
    expect(button).toHaveClass(/danger/)
  })

  it('applies transparent variant class', () => {
    const { container } = render(<IconButton icon="play" label="Play" variant="transparent" />)
    const button = container.querySelector('button')
    expect(button).toHaveClass(/transparent/)
  })

  it('sets type="button" by default', () => {
    render(<IconButton icon="play" label="Play" />)
    const button = screen.getByRole('button', { name: 'Play' })
    expect(button).toHaveAttribute('type', 'button')
  })

  it('can override type prop', () => {
    render(<IconButton icon="play" label="Play" type="submit" />)
    const button = screen.getByRole('button', { name: 'Play' })
    expect(button).toHaveAttribute('type', 'submit')
  })
})
