import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import type { Category } from '@shared/schemas/category.schema'
import type { Channel } from '@shared/schemas/channel.schema'
import type { Video } from '@shared/schemas/video.schema'
import { Feed } from '@/features/feed/Feed'
import { useSearchStore } from '@/stores/search-store'
import { useInfiniteFeedVideos } from '@/api/feed'
import { useInfiniteScroll } from '@/hooks/use-infinite-scroll'
import { FEED_COLUMNS_CACHE_KEY } from '@/lib/feed-columns-cache'

const mockPush = vi.fn()
const mockSentinelRef = { current: null }
let mockSettings: { hideWatchedGlobal?: boolean; feedColumns?: number } | undefined

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: typeof mockPush }) => unknown) =>
    selector({ push: mockPush }),
  HIDE_TOAST_DURATION: 8000,
}))

vi.mock('@/stores/player-store', () => ({
  usePlayerStore: (selector: (s: { queueNext: () => void; addToQueue: () => void }) => unknown) =>
    selector({ queueNext: vi.fn(), addToQueue: vi.fn() }),
}))

vi.mock('@/api/playlists', () => ({
  usePlaylists: () => ({ data: [] }),
  useAddVideoToPlaylist: () => ({ mutate: vi.fn() }),
  useRemoveVideoFromPlaylist: () => ({ mutate: vi.fn() }),
}))

vi.mock('@/api/settings', () => ({
  useSettings: () => ({ data: mockSettings }),
}))

let mockCategories: Category[] = []
let mockCategoriesLoading = false

vi.mock('@/api/categories', () => ({
  useCategories: () => ({ data: mockCategories, isLoading: mockCategoriesLoading }),
}))

let mockChannels: Channel[] = []

vi.mock('@/api/channels', () => ({
  useChannels: () => ({ data: mockChannels }),
}))

let mockIsMobile = false

vi.mock('@/hooks/use-media-query', () => ({
  useMediaQuery: () => mockIsMobile,
}))

let mockVideoTotal: number | undefined
let mockLanguage = 'fr'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: mockLanguage },
  }),
  initReactI18next: { type: '3rdParty', init: vi.fn() },
}))

vi.mock('@/api/feed', () => ({
  useFeedVideoTotal: () => ({
    data: mockVideoTotal === undefined ? undefined : { total: mockVideoTotal },
  }),
  useInfiniteFeedVideos: vi.fn(),
  useHideVideo: () => ({ mutate: vi.fn() }),
}))

vi.mock('@/hooks/use-infinite-scroll', () => ({
  useInfiniteScroll: vi.fn(() => mockSentinelRef),
}))

vi.mock('@/hooks/use-refresh', () => ({
  useRefresh: () => ({
    trigger: vi.fn(),
    isRefreshing: false,
    progress: { current: 0, total: 0 },
    error: null,
    clearError: vi.fn(),
  }),
}))

vi.mock('./feed-grid/FeedGrid', () => ({
  FeedGrid: ({ videos, columnCount }: { videos: Video[]; columnCount?: number }) => (
    <div data-testid="feed-grid" data-column-count={columnCount ?? ''}>
      {videos.map((video) => video.title).join(',')}
    </div>
  ),
}))

const mockUseInfiniteFeedVideos = vi.mocked(useInfiniteFeedVideos)
const mockUseInfiniteScroll = vi.mocked(useInfiniteScroll)

const mockVideo: Video = {
  id: 1,
  youtubeId: 'abc12345678',
  channelId: 1,
  channelName: 'Test Channel',
  channelYoutubeUrl: null,
  channelYoutubeId: 'UCtest',
  channelAvatarUrl: null,
  title: 'Test Video',
  description: null,
  thumbnailUrl: null,
  publishedAt: '2024-01-01T00:00:00.000Z',
  duration: null,
  viewCount: null,
  isHidden: false,
  isShort: false,
  isLive: false,
  watchedAt: null,
  savedPosition: null,
  createdAt: '2024-01-01T00:00:00.000Z',
  isLiked: false,
}

function renderFeed(props: { activeCategoryId?: number | null; initialEntries?: string[] } = {}) {
  return render(
    <MemoryRouter initialEntries={props.initialEntries ?? ['/subscriptions']}>
      <Feed activeCategoryId={props.activeCategoryId ?? null} />
    </MemoryRouter>,
  )
}

describe('Feed — error handling', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockUseInfiniteFeedVideos.mockReset()
    mockUseInfiniteScroll.mockClear()
    mockCategories = []
    mockCategoriesLoading = false
    mockChannels = []
    mockIsMobile = false
    mockSettings = undefined
    localStorage.clear()
    useSearchStore.setState({ searchQuery: '', searchPlaceholder: null })
  })

  it('shows skeleton when loading', () => {
    mockCategories = [
      {
        id: 1,
        name: 'Music',
        position: 0,
        muted: false,
        channelCount: 1,
        videoCount: 2,
        createdAt: '2024-01-01T00:00:00.000Z',
      },
    ]
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      error: null,
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)

    const { container } = renderFeed()
    const skeletonCards = container.querySelectorAll('[data-testid="feed-skeleton-card"]')
    expect(skeletonCards.length).toBeGreaterThan(0)
    const categorySkeletons = container.querySelectorAll('[data-testid="feed-category-skeleton"]')
    expect(categorySkeletons.length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: 'feed.chipAll' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Music (2)' })).not.toBeInTheDocument()
  })

  it('shows category skeleton even when there are no categories', () => {
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      error: null,
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)

    const { container } = renderFeed()

    const categorySkeletons = container.querySelectorAll('[data-testid="feed-category-skeleton"]')
    expect(categorySkeletons.length).toBeGreaterThan(0)
  })

  it('shows category skeleton while categories are loading', () => {
    mockCategoriesLoading = true
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      error: null,
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)

    const { container } = renderFeed()

    const categorySkeletons = container.querySelectorAll('[data-testid="feed-category-skeleton"]')
    expect(categorySkeletons.length).toBeGreaterThan(0)
  })

  it('keeps showing skeleton when an error occurs (no inline error message)', () => {
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('Network error'),
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)

    const { container } = renderFeed()

    const skeletonCards = container.querySelectorAll('[data-testid="feed-skeleton-card"]')
    expect(skeletonCards.length).toBeGreaterThan(0)
  })

  it('does not render inline error message when fetch fails', () => {
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('Network error'),
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)

    renderFeed()

    expect(screen.queryByText('feed.loadError')).not.toBeInTheDocument()
    expect(screen.queryByText('feed.error')).not.toBeInTheDocument()
  })

  it('pushes a toast with the error message when fetch fails', () => {
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('Network error'),
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)

    renderFeed()

    expect(mockPush).toHaveBeenCalledWith('feed.loadError', 'error')
  })

  it('pushes a toast on background refetch error (data already present)', () => {
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: { videos: [], page: 1, totalPages: 1, total: 0, limit: 30 },
      isLoading: false,
      isError: true,
      error: new Error('Network error'),
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)

    renderFeed()

    expect(mockPush).toHaveBeenCalledWith('feed.loadError', 'error')
  })

  it('does not push a toast when there is no error', () => {
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: { videos: [], page: 1, totalPages: 1, total: 0, limit: 30 },
      isLoading: false,
      isError: false,
      error: null,
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)

    renderFeed()

    expect(mockPush).not.toHaveBeenCalled()
  })

  it('pushes the toast at least once when error is present', () => {
    const error = new Error('Network error')
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error,
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)

    renderFeed()

    expect(mockPush).toHaveBeenCalledWith('feed.loadError', 'error')
  })

  it('renders feed content when data is available and no error', () => {
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: { videos: [], page: 1, totalPages: 1, total: 0, limit: 30 },
      isLoading: false,
      isError: false,
      error: null,
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)

    const { container } = renderFeed()
    const skeletonCards = container.querySelectorAll('[data-testid="feed-skeleton-card"]')
    expect(skeletonCards).toHaveLength(0)
  })

  it('uses infinite loading instead of pagination buttons', () => {
    const fetchNextPage = vi.fn()
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: { videos: [mockVideo], page: 1, totalPages: 3, total: 90, limit: 30 },
      isLoading: false,
      isError: false,
      error: null,
      hasNextPage: true,
      isFetchingNextPage: false,
      fetchNextPage,
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)

    renderFeed()

    expect(screen.queryByRole('button', { name: 'pagination.next' })).not.toBeInTheDocument()
    expect(mockUseInfiniteScroll).toHaveBeenCalledWith(fetchNextPage, true, false)
  })

  it('requests watched videos to be hidden when the global setting is enabled', () => {
    mockSettings = { hideWatchedGlobal: true }
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: { videos: [], page: 1, totalPages: 1, total: 0, limit: 30 },
      isLoading: false,
      isError: false,
      error: null,
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)

    renderFeed()

    expect(mockUseInfiniteFeedVideos).toHaveBeenCalledWith(
      expect.objectContaining({ hideWatched: true, limit: 15 }),
    )
  })

  it('passes the configured column count to the feed grid', () => {
    mockSettings = { feedColumns: 5 }
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: { videos: [mockVideo], page: 1, totalPages: 1, total: 1, limit: 30 },
      isLoading: false,
      isError: false,
      error: null,
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)

    renderFeed()

    expect(screen.getByTestId('feed-grid')).toHaveAttribute('data-column-count', '5')
  })

  it('uses the cached column count for loading skeletons before settings load', () => {
    localStorage.setItem(FEED_COLUMNS_CACHE_KEY, '5')
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      error: null,
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)

    const { container } = renderFeed()
    const skeletonCard = container.querySelector('[data-testid="feed-skeleton-card"]')
    const skeletonGrid = skeletonCard?.parentElement as HTMLElement

    expect(skeletonGrid.style.getPropertyValue('--feed-grid-columns-lg')).toBe('5')
    expect(skeletonGrid.style.getPropertyValue('--feed-grid-columns-md')).toBe('4')
    expect(skeletonGrid.style.getPropertyValue('--feed-grid-columns-sm')).toBe('3')
    expect(skeletonGrid.style.getPropertyValue('--feed-grid-columns-xs')).toBe('1')
  })

  it('sets feed search placeholder when all categories are selected', async () => {
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: { videos: [], page: 1, totalPages: 1, total: 0, limit: 30 },
      isLoading: false,
      isError: false,
      error: null,
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)

    renderFeed({ activeCategoryId: null })

    await waitFor(() => {
      expect(useSearchStore.getState().searchPlaceholder).toBe('subscriptions.searchPlaceholder')
    })
  })

  it('sets category search placeholder when a category is selected', async () => {
    mockCategories = [
      {
        id: 1,
        name: 'Music',
        position: 0,
        muted: false,
        channelCount: 1,
        videoCount: 2,
        createdAt: '2024-01-01T00:00:00.000Z',
      },
    ]
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: { videos: [], page: 1, totalPages: 1, total: 0, limit: 30 },
      isLoading: false,
      isError: false,
      error: null,
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)

    renderFeed({ activeCategoryId: 1 })

    await waitFor(() => {
      expect(useSearchStore.getState().searchPlaceholder).toBe(
        'subscriptions.categorySearchPlaceholder',
      )
    })
  })

  it('requests hidden videos when the hidden chip is toggled', async () => {
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: { videos: [mockVideo], page: 1, totalPages: 1, total: 1, limit: 30 },
      isLoading: false,
      isError: false,
      error: null,
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)

    renderFeed()

    expect(mockUseInfiniteFeedVideos).toHaveBeenLastCalledWith(
      expect.objectContaining({ includeHidden: undefined }),
    )

    await userEvent.click(screen.getByRole('button', { name: 'feed.chipHidden' }))

    expect(mockUseInfiniteFeedVideos).toHaveBeenLastCalledWith(
      expect.objectContaining({ includeHidden: true }),
    )
  })
})

const mockChannel: Channel = {
  id: 7,
  name: 'My Channel',
  avatarUrl: null,
  youtubeChannelId: 'UCmychannel',
  muted: false,
  categoryIds: [],
  createdAt: '2024-01-01T00:00:00.000Z',
} as unknown as Channel

describe('Feed — channel strip (mobile)', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockUseInfiniteFeedVideos.mockReset()
    mockUseInfiniteScroll.mockClear()
    mockCategories = [
      {
        id: 1,
        name: 'Music',
        position: 0,
        muted: false,
        channelCount: 1,
        videoCount: 2,
        createdAt: '2024-01-01T00:00:00.000Z',
      },
    ]
    mockCategoriesLoading = false
    mockChannels = [mockChannel]
    mockIsMobile = true
    mockSettings = undefined
    localStorage.clear()
    useSearchStore.setState({ searchQuery: '', searchPlaceholder: null })
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: { videos: [mockVideo], page: 1, totalPages: 1, total: 1, limit: 30 },
      isLoading: false,
      isError: false,
      error: null,
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)
  })

  it('renders the channel strip and category bar on mobile', () => {
    renderFeed()
    expect(screen.getByRole('button', { name: /My Channel/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'feed.chipAll' })).toBeInTheDocument()
  })

  it('does not render the channel strip when not mobile', () => {
    mockIsMobile = false
    renderFeed()
    expect(screen.queryByRole('button', { name: /My Channel/ })).not.toBeInTheDocument()
  })

  it('selecting a channel filters the feed, keeps the category bar and shows the view button', async () => {
    renderFeed()
    await userEvent.click(screen.getByRole('button', { name: /My Channel/ }))
    expect(mockUseInfiniteFeedVideos).toHaveBeenLastCalledWith(
      expect.objectContaining({ channelId: 7 }),
    )
    expect(screen.getByRole('button', { name: 'feed.chipAll' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'subscriptions.viewChannel' })).toBeInTheDocument()
  })

  it('only shows channels of the active category in the strip', () => {
    const inCategory = { ...mockChannel, id: 7, name: 'In Category', categoryIds: [1] } as Channel
    const outCategory = { ...mockChannel, id: 8, name: 'Out Category', categoryIds: [2] } as Channel
    mockChannels = [inCategory, outCategory]
    renderFeed({ activeCategoryId: 1 })
    expect(screen.getByRole('button', { name: /In Category/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Out Category/ })).not.toBeInTheDocument()
  })

  it('strips a stale channel param when the channel no longer exists', async () => {
    renderFeed({ initialEntries: ['/subscriptions?channel=999'] })
    await waitFor(() =>
      expect(mockUseInfiniteFeedVideos).toHaveBeenLastCalledWith(
        expect.objectContaining({ channelId: undefined }),
      ),
    )
  })

  it('re-clicking the active channel deselects it', async () => {
    renderFeed()
    const avatar = screen.getByRole('button', { name: /My Channel/ })
    await userEvent.click(avatar)
    expect(mockUseInfiniteFeedVideos).toHaveBeenLastCalledWith(
      expect.objectContaining({ channelId: 7 }),
    )
    await userEvent.click(avatar)
    expect(screen.getByRole('button', { name: 'feed.chipAll' })).toBeInTheDocument()
    expect(mockUseInfiniteFeedVideos).toHaveBeenLastCalledWith(
      expect.objectContaining({ channelId: undefined }),
    )
  })
})

describe('Feed — category bar counts', () => {
  beforeEach(() => {
    mockUseInfiniteFeedVideos.mockReset()
    mockCategories = [
      {
        id: 1,
        name: 'Music',
        position: 0,
        muted: false,
        channelCount: 1,
        videoCount: 1128,
        createdAt: '2024-01-01T00:00:00.000Z',
      },
    ]
    mockCategoriesLoading = false
    mockChannels = []
    mockIsMobile = false
    mockSettings = undefined
    mockVideoTotal = 2345
    mockLanguage = 'fr'
    useSearchStore.setState({ searchQuery: '', searchPlaceholder: null })
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: { videos: [mockVideo], page: 1, totalPages: 1, total: 1, limit: 30 },
      isLoading: false,
      isError: false,
      error: null,
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)
  })

  function chipLabels() {
    return screen.getAllByRole('button').map((button) => button.textContent)
  }

  it('shows the total on the All chip and formats every count in the current language', () => {
    renderFeed()

    expect(chipLabels()).toContain('feed.chipAll (2\u202f345)')
    expect(chipLabels()).toContain('Music (1\u202f128)')
  })

  it('reformats the counts when the language changes', () => {
    const { rerender } = renderFeed()

    mockLanguage = 'en'
    rerender(
      <MemoryRouter>
        <Feed activeCategoryId={null} />
      </MemoryRouter>,
    )

    expect(chipLabels()).toContain('feed.chipAll (2,345)')
    expect(chipLabels()).toContain('Music (1,128)')
  })

  it('shows the All chip without a count until the total is loaded', () => {
    mockVideoTotal = undefined

    renderFeed()

    expect(chipLabels()).toContain('feed.chipAll')
  })
})
