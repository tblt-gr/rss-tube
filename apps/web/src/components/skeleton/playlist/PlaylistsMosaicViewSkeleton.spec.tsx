import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PlaylistsMosaicViewSkeleton } from './PlaylistsMosaicViewSkeleton'

describe('PlaylistsMosaicViewSkeleton', () => {
  it('renders the default number of skeleton cards (8)', () => {
    const { container } = render(<PlaylistsMosaicViewSkeleton />)
    const cards = container.querySelectorAll('[data-testid="playlist-mosaic-skeleton-card"]')
    expect(cards).toHaveLength(8)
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
    const thumbnails = container.querySelectorAll('[data-testid="playlist-mosaic-skeleton-thumbnail"]')
    expect(thumbnails).toHaveLength(4)
  })

  it('renders a header with title and sort button placeholders', () => {
    const { container } = render(<PlaylistsMosaicViewSkeleton />)
    const header = container.querySelector('[data-testid="playlist-mosaic-skeleton-header"]')
    expect(header).not.toBeNull()
    const skeletons = header!.querySelectorAll('div')
    expect(skeletons.length).toBeGreaterThanOrEqual(2)
  })

  it('is hidden from accessibility tree', () => {
    const { container } = render(<PlaylistsMosaicViewSkeleton />)
    const root = container.firstChild as HTMLElement
    expect(root).toHaveAttribute('aria-hidden', 'true')
  })
})
