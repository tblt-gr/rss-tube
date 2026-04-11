import { render } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { PlaylistViewSkeleton } from './PlaylistViewSkeleton'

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

  it('renders the default number of video list item skeletons (6)', () => {
    const { container } = render(<PlaylistViewSkeleton />)
    const items = container.querySelectorAll('[data-testid="playlist-skeleton-video-item"]')
    expect(items).toHaveLength(6)
  })

  it('renders the specified number of video list item skeletons', () => {
    const { container } = render(<PlaylistViewSkeleton videoCount={3} />)
    const items = container.querySelectorAll('[data-testid="playlist-skeleton-video-item"]')
    expect(items).toHaveLength(3)
  })

  it('is hidden from accessibility tree', () => {
    const { container } = render(<PlaylistViewSkeleton />)
    const root = container.firstChild as HTMLElement
    expect(root).toHaveAttribute('aria-hidden', 'true')
  })
})
