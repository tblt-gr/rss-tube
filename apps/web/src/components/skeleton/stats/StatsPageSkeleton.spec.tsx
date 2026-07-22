import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StatsPageSkeleton } from '@/components/skeleton/stats/StatsPageSkeleton'

describe('StatsPageSkeleton', () => {
  it('renders the four summary card placeholders', () => {
    const { container } = render(<StatsPageSkeleton />)
    const cards = container.querySelectorAll('[data-testid="stats-skeleton-summary-card"]')
    expect(cards).toHaveLength(4)
  })

  it('renders both ranking sections', () => {
    const { container } = render(<StatsPageSkeleton />)
    const sections = container.querySelectorAll('[data-testid="stats-skeleton-ranking-section"]')
    expect(sections).toHaveLength(2)
  })

  it('renders five items per ranking section', () => {
    const { container } = render(<StatsPageSkeleton />)
    const items = container.querySelectorAll('[data-testid="stats-skeleton-ranking-item"]')
    expect(items).toHaveLength(10)
  })

  it('uses a thumbnail placeholder for videos and an avatar placeholder for channels', () => {
    const { container } = render(<StatsPageSkeleton />)
    const thumbnails = container.querySelectorAll('[data-testid="stats-skeleton-item-thumbnail"]')
    const avatars = container.querySelectorAll('[data-testid="stats-skeleton-item-avatar"]')
    expect(thumbnails).toHaveLength(5)
    expect(avatars).toHaveLength(5)
  })

  it('renders the category distribution placeholders', () => {
    const { container } = render(<StatsPageSkeleton />)
    const items = container.querySelectorAll('[data-testid="stats-skeleton-category-item"]')
    expect(items).toHaveLength(4)
  })

  it('is hidden from accessibility tree', () => {
    const { container } = render(<StatsPageSkeleton />)
    const root = container.firstChild as HTMLElement
    expect(root).toHaveAttribute('aria-hidden', 'true')
  })
})
