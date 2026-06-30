import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { HistoryItem } from '@shared/schemas/watch-session.schema'
import type { Video } from '@shared/schemas/video.schema'
import { HistoryPage } from '@/features/history/HistoryPage'

const mockRemoveFromHistory = vi.fn()
const mockClearHistory = vi.fn()
const mockPlay = vi.fn()
const mockAddToQueue = vi.fn()
const mockPush = vi.fn()

vi.mock('@/api/history', () => ({
  useHistory: vi.fn(),
  useRemoveFromHistory: () => ({ mutate: mockRemoveFromHistory }),
  useClearHistory: () => ({ mutate: mockClearHistory, isPending: false }),
}))

vi.mock('@/stores/player-store', () => ({
  usePlayerStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({
      play: mockPlay,
      addToQueue: mockAddToQueue,
      currentVideo: null,
      isPlaying: false,
    }),
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: typeof mockPush }) => unknown) =>
    selector({ push: mockPush }),
}))

vi.mock('@/stores/search-store', () => ({
  useSearchStore: (selector: (s: { searchQuery: string; reset: () => void }) => unknown) =>
    selector({ searchQuery: '', reset: vi.fn() }),
}))

vi.mock('@/hooks/use-search-placeholder', () => ({
  useSetSearchPlaceholder: vi.fn(),
}))

vi.mock('@/hooks/use-infinite-scroll', () => ({
  useInfiniteScroll: () => ({ current: null }),
}))

vi.mock('@/hooks/use-channel-navigate-with-subscribe-check', () => ({
  useChannelNavigateWithSubscribeCheck: () => ({
    navigateToChannel: vi.fn(),
    pendingChannel: null,
    clearPendingChannel: vi.fn(),
  }),
}))

vi.mock('@/hooks/use-playlist-selector-dialog', () => ({
  usePlaylistSelectorDialog: () => ({
    openPlaylistSelector: vi.fn(),
    playlistSelectorDialog: null,
  }),
}))

vi.mock('@/api/playlists', () => ({
  usePlaylists: () => ({ data: [] }),
  useAddVideoToPlaylist: () => ({ mutate: vi.fn() }),
  useRemoveVideoFromPlaylist: () => ({ mutate: vi.fn() }),
}))

const { useHistory } = await import('@/api/history')
const mockUseHistory = vi.mocked(useHistory)

function makeVideo(overrides: Partial<Video> = {}): Video {
  return {
    id: 1,
    youtubeId: 'abc12345678',
    channelId: null,
    channelName: 'Test Channel',
    channelYoutubeId: null,
    channelYoutubeUrl: null,
    channelAvatarUrl: null,
    title: 'Test Video',
    description: null,
    thumbnailUrl: null,
    publishedAt: new Date().toISOString(),
    duration: 120,
    viewCount: null,
    isHidden: false,
    isShort: false,
    isLive: false,
    watchedAt: null,
    savedPosition: null,
    createdAt: new Date().toISOString(),
    isLiked: false,
    ...overrides,
  }
}

function makeHistoryItem(overrides: Partial<HistoryItem> = {}): HistoryItem {
  return {
    video: makeVideo(),
    lastWatchedAt: new Date().toISOString(),
    watchCount: 1,
    lastSessionId: 1,
    ...overrides,
  }
}

function renderHistoryPage() {
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <HistoryPage />
    </MemoryRouter>,
  )
}

describe('HistoryPage', () => {
  beforeEach(() => {
    mockRemoveFromHistory.mockReset()
    mockClearHistory.mockReset()
    mockPlay.mockReset()
    mockPush.mockReset()
  })

  it('renders empty state when items = []', () => {
    mockUseHistory.mockReturnValue({
      items: [],
      isLoading: false,
      error: null,
      fetchNextPage: vi.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
    } as unknown as ReturnType<typeof useHistory>)

    renderHistoryPage()

    expect(screen.getByText('historyPage.emptyState')).toBeInTheDocument()
  })

  it('renders period filter chips', () => {
    mockUseHistory.mockReturnValue({
      items: [],
      isLoading: false,
      error: null,
      fetchNextPage: vi.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
    } as unknown as ReturnType<typeof useHistory>)

    renderHistoryPage()

    expect(screen.getByRole('button', { name: 'historyPage.periodToday' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'historyPage.periodWeek' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'historyPage.periodMonth' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'historyPage.periodAll' })).toBeInTheDocument()
  })

  it('shows "clear all" button when items exist', () => {
    mockUseHistory.mockReturnValue({
      items: [makeHistoryItem()],
      isLoading: false,
      error: null,
      fetchNextPage: vi.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
    } as unknown as ReturnType<typeof useHistory>)

    renderHistoryPage()

    expect(screen.getByRole('button', { name: 'historyPage.clearAll' })).toBeInTheDocument()
  })

  it('opens ClearHistoryDialog when "clear all" is clicked', async () => {
    const user = userEvent.setup()
    mockUseHistory.mockReturnValue({
      items: [makeHistoryItem()],
      isLoading: false,
      error: null,
      fetchNextPage: vi.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
    } as unknown as ReturnType<typeof useHistory>)

    renderHistoryPage()

    await user.click(screen.getByRole('button', { name: 'historyPage.clearAll' }))

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('clearHistoryDialog.confirm')).toBeInTheDocument()
  })

  it('renders day group headers based on lastWatchedAt values', () => {
    const today = new Date()
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)
    yesterday.setHours(today.getHours() - 2)

    mockUseHistory.mockReturnValue({
      items: [
        makeHistoryItem({ lastWatchedAt: today.toISOString(), lastSessionId: 1 }),
        makeHistoryItem({
          video: makeVideo({ id: 2, title: 'Yesterday Video' }),
          lastWatchedAt: yesterday.toISOString(),
          lastSessionId: 2,
        }),
      ],
      isLoading: false,
      error: null,
      fetchNextPage: vi.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
    } as unknown as ReturnType<typeof useHistory>)

    renderHistoryPage()

    expect(screen.getByText('historyPage.dayToday')).toBeInTheDocument()
    expect(screen.getByText('historyPage.dayYesterday')).toBeInTheDocument()
  })

  it('does not show watchCount badge when watchCount = 1', () => {
    mockUseHistory.mockReturnValue({
      items: [makeHistoryItem({ watchCount: 1 })],
      isLoading: false,
      error: null,
      fetchNextPage: vi.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
    } as unknown as ReturnType<typeof useHistory>)

    renderHistoryPage()

    expect(screen.queryByText('historyPage.watchCount_one')).not.toBeInTheDocument()
    expect(screen.queryByText('historyPage.watchCount')).not.toBeInTheDocument()
  })

  it('shows watchCount badge when watchCount > 1', () => {
    mockUseHistory.mockReturnValue({
      items: [makeHistoryItem({ watchCount: 3 })],
      isLoading: false,
      error: null,
      fetchNextPage: vi.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
    } as unknown as ReturnType<typeof useHistory>)

    renderHistoryPage()

    expect(screen.getByText('historyPage.watchCount')).toBeInTheDocument()
  })

  it('removes every history session for the selected video', async () => {
    const user = userEvent.setup()
    mockUseHistory.mockReturnValue({
      items: [
        makeHistoryItem({
          video: makeVideo({ id: 7 }),
          watchCount: 3,
          lastSessionId: 99,
        }),
      ],
      isLoading: false,
      error: null,
      fetchNextPage: vi.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
    } as unknown as ReturnType<typeof useHistory>)

    renderHistoryPage()

    await user.click(screen.getByRole('button', { name: 'historyPage.videoOptionsAriaLabel' }))
    await user.click(
      screen.getByRole('menuitem', { name: 'historyPage.contextMenu.removeFromHistory' }),
    )

    expect(mockRemoveFromHistory).toHaveBeenCalledWith(7, expect.any(Object))
  })

  it('ClearHistoryDialog confirm calls useClearHistory', async () => {
    const user = userEvent.setup()
    mockClearHistory.mockImplementation(
      (_: undefined, { onSuccess }: { onSuccess: () => void }) => {
        onSuccess()
      },
    )
    mockUseHistory.mockReturnValue({
      items: [makeHistoryItem()],
      isLoading: false,
      error: null,
      fetchNextPage: vi.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
    } as unknown as ReturnType<typeof useHistory>)

    renderHistoryPage()

    await user.click(screen.getByRole('button', { name: 'historyPage.clearAll' }))
    await user.click(screen.getByRole('button', { name: 'common.confirm' }))

    await waitFor(() => expect(mockClearHistory).toHaveBeenCalled())
  })
})
