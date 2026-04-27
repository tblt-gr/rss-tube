import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Feed } from './Feed'

const mockPush = vi.fn()

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: typeof mockPush }) => unknown) =>
    selector({ push: mockPush }),
}))

vi.mock('@/stores/player-store', () => ({
  usePlayerStore: (selector: (s: { play: () => void; addToQueue: () => void }) => unknown) =>
    selector({ play: vi.fn(), addToQueue: vi.fn() }),
}))

vi.mock('@/api/playlists', () => ({
  usePlaylists: () => ({ data: [] }),
  useAddVideoToPlaylist: () => ({ mutate: vi.fn() }),
}))

vi.mock('@/api/settings', () => ({
  useSettings: () => ({ data: undefined }),
}))

vi.mock('@/api/categories', () => ({
  useCategories: () => ({ data: [] }),
}))

vi.mock('@/api/feed', () => ({
  useFeedVideos: vi.fn(),
  useHideVideo: () => ({ mutate: vi.fn() }),
}))

import { useFeedVideos } from '@/api/feed'

const mockUseFeedVideos = vi.mocked(useFeedVideos)

function renderFeed(props: { activeCategoryId?: number | null; onCategoryChange?: (id: number | null) => void } = {}) {
  return render(<Feed activeCategoryId={props.activeCategoryId ?? null} onCategoryChange={props.onCategoryChange ?? vi.fn()} />)
}

describe('Feed — error handling', () => {
  beforeEach(() => {
    mockPush.mockReset()
  })

  it('shows skeleton when loading', () => {
    mockUseFeedVideos.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      error: null,
    } as unknown as ReturnType<typeof useFeedVideos>)

    const { container } = renderFeed()
    const skeletonCards = container.querySelectorAll('[data-testid="feed-skeleton-card"]')
    expect(skeletonCards.length).toBeGreaterThan(0)
  })

  it('keeps showing skeleton when an error occurs (no inline error message)', () => {
    mockUseFeedVideos.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('Network error'),
    } as unknown as ReturnType<typeof useFeedVideos>)

    const { container } = renderFeed()

    const skeletonCards = container.querySelectorAll('[data-testid="feed-skeleton-card"]')
    expect(skeletonCards.length).toBeGreaterThan(0)
  })

  it('does not render inline error message when fetch fails', () => {
    mockUseFeedVideos.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('Network error'),
    } as unknown as ReturnType<typeof useFeedVideos>)

    renderFeed()

    expect(screen.queryByText('feed.loadError')).not.toBeInTheDocument()
    expect(screen.queryByText('feed.error')).not.toBeInTheDocument()
  })

  it('pushes a toast with the error message when fetch fails', () => {
    mockUseFeedVideos.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('Network error'),
    } as unknown as ReturnType<typeof useFeedVideos>)

    renderFeed()

    expect(mockPush).toHaveBeenCalledWith('feed.loadError', 'error')
  })

  it('pushes a toast on background refetch error (data already present)', () => {
    mockUseFeedVideos.mockReturnValue({
      data: { videos: [], page: 1, totalPages: 1, total: 0, limit: 30 },
      isLoading: false,
      isError: true,
      error: new Error('Network error'),
    } as unknown as ReturnType<typeof useFeedVideos>)

    renderFeed()

    expect(mockPush).toHaveBeenCalledWith('feed.loadError', 'error')
  })

  it('does not push a toast when there is no error', () => {
    mockUseFeedVideos.mockReturnValue({
      data: { videos: [], page: 1, totalPages: 1, total: 0, limit: 30 },
      isLoading: false,
      isError: false,
      error: null,
    } as unknown as ReturnType<typeof useFeedVideos>)

    renderFeed()

    expect(mockPush).not.toHaveBeenCalled()
  })

  it('pushes the toast at least once when error is present', () => {
    const error = new Error('Network error')
    mockUseFeedVideos.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error,
    } as unknown as ReturnType<typeof useFeedVideos>)

    renderFeed()

    expect(mockPush).toHaveBeenCalledWith('feed.loadError', 'error')
  })

  it('renders feed content when data is available and no error', () => {
    mockUseFeedVideos.mockReturnValue({
      data: { videos: [], page: 1, totalPages: 1, total: 0, limit: 30 },
      isLoading: false,
      isError: false,
      error: null,
    } as unknown as ReturnType<typeof useFeedVideos>)

    const { container } = renderFeed()
    const skeletonCards = container.querySelectorAll('[data-testid="feed-skeleton-card"]')
    expect(skeletonCards).toHaveLength(0)
  })
})
