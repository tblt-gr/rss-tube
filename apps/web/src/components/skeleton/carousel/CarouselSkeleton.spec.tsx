import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CarouselSkeleton } from '@/components/skeleton/carousel/CarouselSkeleton'

describe('CarouselSkeleton', () => {
  it('renders the configured number of visible skeleton cards', () => {
    const { container } = render(<CarouselSkeleton count={3} />)

    expect(container.querySelectorAll('[data-testid="carousel-skeleton-card"]')).toHaveLength(3)
  })

  it('applies responsive column variables', () => {
    const { container } = render(<CarouselSkeleton count={5} columnCount={5} />)
    const root = container.firstChild as HTMLElement

    expect(root.style.getPropertyValue('--feed-grid-columns-lg')).toBe('5')
    expect(root.style.getPropertyValue('--feed-grid-columns-md')).toBe('4')
    expect(root.style.getPropertyValue('--feed-grid-columns-sm')).toBe('3')
    expect(root.style.getPropertyValue('--feed-grid-columns-xs')).toBe('1')
  })
})
