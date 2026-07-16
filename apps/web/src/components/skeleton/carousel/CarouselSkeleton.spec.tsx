import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CarouselSkeleton } from '@/components/skeleton/carousel/CarouselSkeleton'

describe('CarouselSkeleton', () => {
  it('renders the configured number of visible skeleton cards', () => {
    const { container } = render(<CarouselSkeleton count={3} />)

    expect(container.querySelectorAll('[data-testid="carousel-skeleton-card"]')).toHaveLength(3)
  })

  it('exposes a measured card width', () => {
    const { container } = render(<CarouselSkeleton count={5} columnCount={5} />)
    const root = container.firstChild as HTMLElement

    expect(root.style.getPropertyValue('--feed-card-width')).toBe('280px')
  })
})
