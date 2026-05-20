import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PlaylistsMosaicViewSkeleton } from './PlaylistsMosaicViewSkeleton'

describe('PlaylistsMosaicViewSkeleton', () => {
  it('renders the default number of skeleton cards (10)', () => {
    const { container } = render(<PlaylistsMosaicViewSkeleton />)
    const cards = container.querySelectorAll('[data-testid="playlist-mosaic-skeleton-card"]')
    expect(cards).toHaveLength(10)
  })

  it('renders the specified number of skeleton cards', () => {
    const { container } = render(<PlaylistsMosaicViewSkeleton count={4} />)
    const cards = container.querySelectorAll('[data-testid="playlist-mosaic-skeleton-card"]')
    expect(cards).toHaveLength(4)
  })

  it('each card has a thumbnail placeholder', () => {
    const { container } = render(<PlaylistsMosaicViewSkeleton count={1} />)
    const thumbnail = container.querySelector('[data-testid="playlist-mosaic-skeleton-thumbnail"]')
    expect(thumbnail).not.toBeNull()
  })

  it('renders the correct number of thumbnails when count is specified', () => {
    const { container } = render(<PlaylistsMosaicViewSkeleton count={4} />)
    const thumbnails = container.querySelectorAll(
      '[data-testid="playlist-mosaic-skeleton-thumbnail"]',
    )
    expect(thumbnails).toHaveLength(4)
  })

  it('is hidden from accessibility tree', () => {
    const { container } = render(<PlaylistsMosaicViewSkeleton />)
    const root = container.firstChild as HTMLElement
    expect(root).toHaveAttribute('aria-hidden', 'true')
  })
})
