import { render } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { Skeleton } from '@/components/skeleton/Skeleton'

describe('Skeleton', () => {
  it('renders a div with shimmer animation class', () => {
    const { container } = render(<Skeleton width="100%" height={20} />)
    const el = container.firstChild as HTMLElement
    expect(el).not.toBeNull()
    expect(el.tagName).toBe('DIV')
    expect(el.className).toMatch(/shimmer/)
  })

  it('applies inline width and height styles', () => {
    const { container } = render(<Skeleton width={120} height={14} />)
    const el = container.firstChild as HTMLElement
    expect(el.style.width).toBe('120px')
    expect(el.style.height).toBe('14px')
  })

  it('accepts string width like "100%"', () => {
    const { container } = render(<Skeleton width="100%" height={20} />)
    const el = container.firstChild as HTMLElement
    expect(el.style.width).toBe('100%')
  })

  it('applies border-radius style when provided', () => {
    const { container } = render(<Skeleton width={40} height={40} borderRadius="50%" />)
    const el = container.firstChild as HTMLElement
    expect(el.style.borderRadius).toBe('50%')
  })

  it('applies additional className when provided', () => {
    const { container } = render(<Skeleton width={100} height={20} className="extra" />)
    const el = container.firstChild as HTMLElement
    expect(el.className).toContain('extra')
  })

  it('has aria-hidden set to true', () => {
    const { container } = render(<Skeleton width={100} height={20} />)
    const el = container.firstChild as HTMLElement
    expect(el).toHaveAttribute('aria-hidden', 'true')
  })
})
