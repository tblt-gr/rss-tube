import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { FeedSkeleton } from '@/components/skeleton/feed/FeedSkeleton'

describe('FeedSkeleton', () => {
  it('renders the default number of skeleton cards (15)', () => {
    const { container } = render(<FeedSkeleton />)
    const cards = container.querySelectorAll('[data-testid="feed-skeleton-card"]')
    expect(cards).toHaveLength(15)
  })

  it('renders the specified number of skeleton cards', () => {
    const { container } = render(<FeedSkeleton count={5} />)
    const cards = container.querySelectorAll('[data-testid="feed-skeleton-card"]')
    expect(cards).toHaveLength(5)
  })

  it('applies the configured number of columns to the skeleton grid', () => {
    const { container } = render(<FeedSkeleton columnCount={5} />)
    const root = container.firstChild as HTMLElement
    expect(root.style.getPropertyValue('--feed-grid-columns-lg')).toBe('5')
    expect(root.style.getPropertyValue('--feed-grid-columns-md')).toBe('4')
    expect(root.style.getPropertyValue('--feed-grid-columns-sm')).toBe('3')
    expect(root.style.getPropertyValue('--feed-grid-columns-xs')).toBe('1')
  })

  it('each card contains a thumbnail placeholder', () => {
    const { container } = render(<FeedSkeleton count={1} />)
    const thumbnail = container.querySelector('[data-testid="feed-skeleton-thumbnail"]')
    expect(thumbnail).not.toBeNull()
  })

  it('each card contains text bar placeholders', () => {
    const { container } = render(<FeedSkeleton count={1} />)
    const textBars = container.querySelectorAll('[data-testid="feed-skeleton-text"]')
    expect(textBars.length).toBeGreaterThanOrEqual(2)
  })

  it('is hidden from accessibility tree', () => {
    const { container } = render(<FeedSkeleton count={1} />)
    const root = container.firstChild as HTMLElement
    expect(root).toHaveAttribute('aria-hidden', 'true')
  })
})
