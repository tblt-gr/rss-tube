import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PlaylistViewSkeleton } from '@/components/skeleton/playlist/PlaylistViewSkeleton'

describe('PlaylistViewSkeleton', () => {
  it('renders the side panel skeleton', () => {
    const { container } = render(<PlaylistViewSkeleton />)
    const sidePanel = container.querySelector('[data-testid="playlist-skeleton-side-panel"]')
    expect(sidePanel).not.toBeNull()
  })

  it('renders the thumbnail placeholder in the side panel', () => {
    const { container } = render(<PlaylistViewSkeleton />)
    const thumbnail = container.querySelector('[data-testid="playlist-skeleton-thumbnail"]')
    expect(thumbnail).not.toBeNull()
  })

  it('renders the default number of video list item skeletons (15)', () => {
    const { container } = render(<PlaylistViewSkeleton />)
    const items = container.querySelectorAll('[data-testid="playlist-skeleton-video-item"]')
    expect(items).toHaveLength(15)
  })

  it('renders a sort button skeleton', () => {
    const { container } = render(<PlaylistViewSkeleton />)
    const sortButton = container.querySelector('[data-testid="playlist-skeleton-sort-button"]')
    expect(sortButton).not.toBeNull()
  })

  it('renders the specified number of video list item skeletons', () => {
    const { container } = render(<PlaylistViewSkeleton videoCount={3} />)
    const items = container.querySelectorAll('[data-testid="playlist-skeleton-video-item"]')
    expect(items).toHaveLength(3)
  })

  it('fills the thumbnail column and derives its height from the video aspect ratio', () => {
    const { container } = render(<PlaylistViewSkeleton videoCount={1} />)
    const thumbnail = container.querySelector(
      '[data-testid="playlist-skeleton-video-thumbnail"] > div',
    )

    expect(thumbnail).toHaveStyle({ width: '100%', height: 'auto' })
  })

  it('is hidden from accessibility tree', () => {
    const { container } = render(<PlaylistViewSkeleton />)
    const root = container.firstChild as HTMLElement
    expect(root).toHaveAttribute('aria-hidden', 'true')
  })
})
