import { render } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { Icon } from './Icon'

describe('Icon', () => {
  it('renders an SVG element', () => {
    const { container } = render(<Icon name="menu" />)
    expect(container.querySelector('svg')).not.toBeNull()
  })

  it('renders with aria-hidden by default', () => {
    const { container } = render(<Icon name="menu" />)
    const svg = container.querySelector('svg')
    expect(svg).toHaveAttribute('aria-hidden', 'true')
  })

  it('renders with a custom aria-label when provided', () => {
    const { container } = render(<Icon name="refresh" aria-label="Refresh feed" />)
    const svg = container.querySelector('svg')
    expect(svg).toHaveAttribute('aria-label', 'Refresh feed')
    expect(svg).not.toHaveAttribute('aria-hidden')
  })

  it('applies spinning class when spinning prop is true', () => {
    const { container } = render(<Icon name="refresh" spinning />)
    const svg = container.querySelector('svg')
    expect(svg?.getAttribute('class')).toContain('spinning')
  })

  it('does not apply spinning class by default', () => {
    const { container } = render(<Icon name="refresh" />)
    const svg = container.querySelector('svg')
    expect(svg?.getAttribute('class') ?? '').not.toContain('spinning')
  })

  it('renders all known icon names without throwing', () => {
    const iconNames = [
      'menu',
      'refresh',
      'search',
      'settings',
      'subscriptions',
      'playlist',
      'chevron-up',
      'chevron-down',
      'add-circle',
      'watch-later',
      'save-to-playlist',
      'hide',
      'more-vert',
      'play',
      'shuffle',
      'more-horiz',
      'edit',
      'delete',
      'add',
      'check',
    ] as const

    for (const name of iconNames) {
      const { container } = render(<Icon name={name} />)
      expect(container.querySelector('svg')).not.toBeNull()
    }
  })

  it('renders with a custom className', () => {
    const { container } = render(<Icon name="menu" className="my-custom-class" />)
    const svg = container.querySelector('svg')
    expect(svg?.getAttribute('class')).toContain('my-custom-class')
  })

  it('renders a strikethrough line when showStrikethrough is true', () => {
    const { container } = render(<Icon name="hide" showStrikethrough />)
    expect(container.querySelector('line')).not.toBeNull()
  })

  it('does not render a strikethrough line by default', () => {
    const { container } = render(<Icon name="hide" />)
    expect(container.querySelector('line')).toBeNull()
  })
})
