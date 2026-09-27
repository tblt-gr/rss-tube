import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router'
import { PlaylistView } from '@/features/playlists/PlaylistView'

const mockPush = vi.fn()

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: typeof mockPush }) => unknown) =>
    selector({ push: mockPush }),
  HIDE_TOAST_DURATION: 8000,
}))

const mockPlay = vi.fn()
const mockQueueNext = vi.fn()
const mockAddToQueue = vi.fn()
const mockSetQueue = vi.fn()
const mockTogglePlayback = vi.fn()
let mockCurrentVideo: { id: number } | null = null
let mockIsPlaying = false
let mockPlayerState = 'hidden'
let mockQueueLength = 0
let mockQueueItems: { id: number }[] = []
let mockQueueSourceName: string | null = null

vi.mock('@/stores/player-store', () => {
  const usePlayerStore = (
    selector: (s: {
      play: typeof mockPlay
      queueNext: typeof mockQueueNext
      addToQueue: typeof mockAddToQueue
      setQueue: typeof mockSetQueue
      currentVideo: typeof mockCurrentVideo
      playerState: string
      queue: { length: number }
      isPlaying: boolean
      togglePlayback: typeof mockTogglePlayback
    }) => unknown,
  ) =>
    selector({
      play: mockPlay,
      queueNext: mockQueueNext,
      addToQueue: mockAddToQueue,
      setQueue: mockSetQueue,
      currentVideo: mockCurrentVideo,
      playerState: mockPlayerState,
      queue: { length: mockQueueLength },
      isPlaying: mockIsPlaying,
      togglePlayback: mockTogglePlayback,
    })
  usePlayerStore.getState = () => ({
    play: mockPlay,
    queueNext: mockQueueNext,
    setQueue: mockSetQueue,
    currentVideo: mockCurrentVideo,
    playerState: mockPlayerState,
    queue: mockQueueItems,
    queueSourceName: mockQueueSourceName,
  })
  return { usePlayerStore }
})

vi.mock('@/hooks/use-channel-navigate-with-subscribe-check', () => ({
  useChannelNavigateWithSubscribeCheck: () => ({
    navigateToChannel: vi.fn(),
    pendingChannel: null,
    clearPendingChannel: vi.fn(),
  }),
}))

const mockResetThumbnail = vi.fn()
const mockRemoveVideo = vi.fn()
const mockAddVideo = vi.fn()
const mockMoveVideo = vi.fn()
const mockSetThumbnail = vi.fn()
const mockReorderVideos = vi.fn()
const mockVideoIdsRefetch = vi.fn()

const makeVideo = (
  id: number,
  title: string,
  addedAt: string,
  publishedAt: string,
  position: number,
) => ({
  id: id * 10,
  playlistId: 1,
  videoId: id * 100,
  position,
  addedAt,
  video: {
    id: id * 100,
    youtubeId: `vid${id}2345678`,
    channelId: 1,
    channelName: 'Test Channel',
    channelYoutubeUrl: 'https://www.youtube.com/channel/UCtest',
    channelYoutubeId: 'UCtest',
    title,
    description: null,
    thumbnailUrl: `https://i3.ytimg.com/vi/vid${id}2345678/mqdefault.jpg`,
    publishedAt,
    duration: null,
    viewCount: id * 1000,
    isHidden: false,
    isShort: false,
    isLive: false,
    watchedAt: null,
    savedPosition: null,
    createdAt: '2024-01-01T00:00:00.000Z',
    isLiked: false,
  },
})

const mockPlaylistMeta = {
  slug: 'test-playlist',
  name: 'Test Playlist',
  type: 'DEFAULT' as const,
  thumbnailUrl: 'https://example.com/cover.jpg' as string | null,
  videoCount: 3,
  updatedAt: '2024-01-01T00:00:00.000Z',
}

const mockVideos = [
  makeVideo(3, 'Gamma Video', '2024-02-01T00:00:00.000Z', '2024-02-01T00:00:00.000Z', 2),
  makeVideo(2, 'Beta Video', '2024-03-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z', 1),
  makeVideo(1, 'Alpha Video', '2024-01-01T00:00:00.000Z', '2024-03-01T00:00:00.000Z', 0),
]
const mockFullVideos = [
  ...mockVideos,
  makeVideo(4, 'Delta Video', '2024-04-01T00:00:00.000Z', '2024-04-01T00:00:00.000Z', 3),
]

let capturedInfinitePlaylistSort: string | undefined = undefined
type MockPlaylistMeta = Omit<typeof mockPlaylistMeta, 'type'> & { type: string }

let mockUseInfinitePlaylistReturn: {
  videos: typeof mockVideos
  playlist: MockPlaylistMeta | undefined
  isLoading: boolean
  error: Error | null
  hasNextPage: boolean
  fetchNextPage: () => void
  isFetchingNextPage: boolean
} = {
  videos: mockVideos,
  playlist: mockPlaylistMeta,
  isLoading: false,
  error: null,
  hasNextPage: false,
  fetchNextPage: vi.fn(),
  isFetchingNextPage: false,
}

let mockVideoIdsFetching = false

const mockFetchQuery = vi.fn()

vi.mock('@tanstack/react-query', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-query')>()
  return {
    ...actual,
    useQueryClient: () => ({ fetchQuery: mockFetchQuery }),
  }
})

vi.mock('@/api/playlists', () => ({
  useInfinitePlaylist: (_slug: string, params: { sort?: string }) => {
    capturedInfinitePlaylistSort = params.sort
    return mockUseInfinitePlaylistReturn
  },
  usePlaylistVideoIds: () => ({
    data: { ids: [300, 200, 100] },
    isFetching: mockVideoIdsFetching,
    refetch: mockVideoIdsRefetch,
  }),
  usePlaylist: () => ({ data: undefined }),
  useRemoveVideoFromPlaylist: () => ({ mutate: mockRemoveVideo }),
  useAddVideoToPlaylist: () => ({ mutate: mockAddVideo }),
  useMoveVideoInPlaylist: () => ({ mutate: mockMoveVideo }),
  useSetPlaylistThumbnail: () => ({ mutate: mockSetThumbnail }),
  useResetPlaylistThumbnail: () => ({ mutate: mockResetThumbnail }),
  useReorderPlaylistVideos: () => ({ mutate: mockReorderVideos }),
  playlistDetailQueryOptions: (slug: string) => ({ queryKey: ['playlists', slug] }),
  playlistPageQueryOptions: (slug: string, params: { sort?: string; page: number }) => ({
    queryKey: ['playlists', slug, params],
  }),
}))

function renderWithProviders() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/playlists/test-playlist']}>
        <Routes>
          <Route path="/playlists/:slug" element={<PlaylistView />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const mockProtectedPlaylistMeta = { ...mockPlaylistMeta, type: 'WATCH_LATER' as const }

describe('PlaylistView — Reset thumbnail menu item', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockPlay.mockReset()
    mockQueueNext.mockReset()
    mockAddToQueue.mockReset()
    mockSetQueue.mockReset()
    mockTogglePlayback.mockReset()
    mockCurrentVideo = null
    mockIsPlaying = false
    mockPlayerState = 'hidden'
    mockQueueLength = 0
    mockQueueItems = []
    mockQueueSourceName = null
    mockResetThumbnail.mockReset()
    mockReorderVideos.mockReset()
    mockAddVideo.mockReset()
    mockVideoIdsFetching = false
    mockVideoIdsRefetch.mockResolvedValue({ data: { ids: [300, 200, 100] } })
    mockUseInfinitePlaylistReturn = {
      videos: mockVideos,
      playlist: mockProtectedPlaylistMeta,
      isLoading: false,
      error: null,
      hasNextPage: false,
      fetchNextPage: vi.fn(),
      isFetchingNextPage: false,
    }
  })

  it('shows "Reset thumbnail" menu item when thumbnailUrl is set', async () => {
    const user = userEvent.setup()
    mockUseInfinitePlaylistReturn = {
      ...mockUseInfinitePlaylistReturn,
      playlist: mockPlaylistMeta,
    }
    renderWithProviders()

    const optionsButton = screen.getByRole('button', { name: 'playlistView.optionsAriaLabel' })
    await user.click(optionsButton)

    expect(screen.getByText('playlistView.resetThumbnail')).toBeInTheDocument()
  })

  it('does not show "Reset thumbnail" menu item when thumbnailUrl is null', async () => {
    const user = userEvent.setup()
    mockUseInfinitePlaylistReturn = {
      ...mockUseInfinitePlaylistReturn,
      playlist: { ...mockPlaylistMeta, thumbnailUrl: null },
    }

    renderWithProviders()

    const optionsButton = screen.getByRole('button', { name: 'playlistView.optionsAriaLabel' })
    await user.click(optionsButton)

    expect(screen.queryByText('playlistView.resetThumbnail')).not.toBeInTheDocument()
  })

  it('calls resetThumbnail and closes menu on click', async () => {
    const user = userEvent.setup()
    mockUseInfinitePlaylistReturn = {
      ...mockUseInfinitePlaylistReturn,
      playlist: mockPlaylistMeta,
    }
    renderWithProviders()

    const optionsButton = screen.getByRole('button', { name: 'playlistView.optionsAriaLabel' })
    await user.click(optionsButton)

    const resetButton = screen.getByText('playlistView.resetThumbnail')
    await user.click(resetButton)

    expect(mockResetThumbnail).toHaveBeenCalledWith(
      { playlistSlug: 'test-playlist' },
      expect.any(Object),
    )
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('pushes thumbnailReset toast on success', async () => {
    const user = userEvent.setup()
    mockUseInfinitePlaylistReturn = {
      ...mockUseInfinitePlaylistReturn,
      playlist: mockPlaylistMeta,
    }
    renderWithProviders()

    const optionsButton = screen.getByRole('button', { name: 'playlistView.optionsAriaLabel' })
    await user.click(optionsButton)

    const resetButton = screen.getByText('playlistView.resetThumbnail')
    await user.click(resetButton)

    const [, options] = mockResetThumbnail.mock.calls[0]
    act(() => options.onSuccess())

    expect(mockPush).toHaveBeenCalledWith('toast.thumbnailReset')
  })

  it('rebuilds the queue in the current sort when a different queue is active', async () => {
    const user = userEvent.setup()
    mockPlayerState = 'mini'
    mockQueueItems = [{ id: 999 }]
    mockQueueSourceName = 'Other Playlist'
    renderWithProviders()

    await user.click(screen.getAllByRole('button', { name: 'playlistView.playVideoAriaLabel' })[0])

    await waitFor(() => {
      expect(mockSetQueue).toHaveBeenCalledWith(
        mockVideos.map((item) => item.video),
        'playlist.watchLaterName',
        'test-playlist',
        expect.objectContaining({ sort: 'dateAddedNewest', page: 1, hasMore: false, total: 3 }),
      )
      expect(mockPlay).toHaveBeenCalledWith(mockVideos[0].video)
    })
    expect(mockQueueNext).not.toHaveBeenCalled()
  })
})

describe('PlaylistView — Sort', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockPlay.mockReset()
    mockAddToQueue.mockReset()
    mockSetQueue.mockReset()
    mockTogglePlayback.mockReset()
    mockCurrentVideo = null
    mockIsPlaying = false
    mockPlayerState = 'hidden'
    mockQueueLength = 0
    mockQueueItems = []
    mockQueueSourceName = null
    mockAddVideo.mockReset()
    mockVideoIdsFetching = false
    mockVideoIdsRefetch.mockResolvedValue({ data: { ids: [300, 200, 100] } })
    capturedInfinitePlaylistSort = undefined
    mockUseInfinitePlaylistReturn = {
      videos: mockVideos,
      playlist: mockPlaylistMeta,
      isLoading: false,
      error: null,
      hasNextPage: false,
      fetchNextPage: vi.fn(),
      isFetchingNextPage: false,
    }
  })

  it('renders a sort button', () => {
    renderWithProviders()
    expect(screen.getByRole('button', { name: 'playlistView.sortAriaLabel' })).toBeInTheDocument()
  })

  it('renders the sort chevron after the label', () => {
    renderWithProviders()

    const sortButton = screen.getByRole('button', { name: 'playlistView.sortAriaLabel' })
    const icon = sortButton.querySelector('svg')
    const path = sortButton.querySelector('path')

    expect(sortButton.textContent).toBe('playlistView.sort.dateAddedNewest')
    expect(icon).toBe(sortButton.lastElementChild)
    expect(path).toHaveAttribute('d', 'M7.41 7.84L12 12.42l4.59-4.58L18 9.25l-6 6-6-6z')
  })

  it('opens sort menu when sort button is clicked', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const sortButton = screen.getByRole('button', { name: 'playlistView.sortAriaLabel' })
    await user.click(sortButton)

    expect(screen.getByRole('menu', { name: 'playlistView.sortAriaLabel' })).toBeInTheDocument()
  })

  it('displays all 6 sort options', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const sortButton = screen.getByRole('button', { name: 'playlistView.sortAriaLabel' })
    await user.click(sortButton)

    expect(
      screen.getByRole('menuitemradio', { name: 'playlistView.sort.position' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('menuitemradio', { name: 'playlistView.sort.dateAddedNewest' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('menuitemradio', { name: 'playlistView.sort.dateAddedOldest' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('menuitemradio', { name: 'playlistView.sort.publishedNewest' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('menuitemradio', { name: 'playlistView.sort.publishedOldest' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('menuitemradio', { name: 'playlistView.sort.mostPopular' }),
    ).toBeInTheDocument()
  })

  it('passes selected sort option to useInfinitePlaylist', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const sortButton = screen.getByRole('button', { name: 'playlistView.sortAriaLabel' })
    await user.click(sortButton)
    await user.click(
      screen.getByRole('menuitemradio', { name: 'playlistView.sort.publishedNewest' }),
    )

    expect(capturedInfinitePlaylistSort).toBe('publishedNewest')
  })

  it('default sort is dateAddedNewest', () => {
    renderWithProviders()
    expect(capturedInfinitePlaylistSort).toBe('dateAddedNewest')
  })

  it('closes sort menu when a sort option is selected', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const sortButton = screen.getByRole('button', { name: 'playlistView.sortAriaLabel' })
    await user.click(sortButton)
    await user.click(
      screen.getByRole('menuitemradio', { name: 'playlistView.sort.dateAddedOldest' }),
    )

    expect(
      screen.queryByRole('menu', { name: 'playlistView.sortAriaLabel' }),
    ).not.toBeInTheDocument()
  })

  it('shows drag handles only in position sort mode', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    expect(screen.queryAllByRole('button', { name: /playlistView\.reorderVideo/ })).toHaveLength(0)

    const sortButton = screen.getByRole('button', { name: 'playlistView.sortAriaLabel' })
    await user.click(sortButton)
    await user.click(screen.getByRole('menuitemradio', { name: 'playlistView.sort.position' }))

    expect(screen.getAllByRole('button', { name: /playlistView\.reorderVideo/ })).toHaveLength(3)
  })

  it('closes sort menu when clicking outside', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const sortButton = screen.getByRole('button', { name: 'playlistView.sortAriaLabel' })
    await user.click(sortButton)

    expect(screen.getByRole('menu', { name: 'playlistView.sortAriaLabel' })).toBeInTheDocument()

    await user.click(document.body)

    expect(
      screen.queryByRole('menu', { name: 'playlistView.sortAriaLabel' }),
    ).not.toBeInTheDocument()
  })
})

describe('PlaylistView — Reorder', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockPlay.mockReset()
    mockSetQueue.mockReset()
    mockTogglePlayback.mockReset()
    mockCurrentVideo = null
    mockIsPlaying = false
    mockPlayerState = 'hidden'
    mockQueueLength = 0
    mockQueueItems = []
    mockQueueSourceName = null
    mockReorderVideos.mockReset()
    mockAddVideo.mockReset()
    mockVideoIdsFetching = false
    mockVideoIdsRefetch.mockResolvedValue({ data: { ids: [300, 200, 100] } })
    mockUseInfinitePlaylistReturn = {
      videos: mockVideos,
      playlist: mockPlaylistMeta,
      isLoading: false,
      error: null,
      hasNextPage: false,
      fetchNextPage: vi.fn(),
      isFetchingNextPage: false,
    }
  })

  async function switchToPositionSort() {
    const user = userEvent.setup()
    const sortButton = screen.getByRole('button', { name: 'playlistView.sortAriaLabel' })
    await user.click(sortButton)
    await user.click(screen.getByRole('menuitemradio', { name: 'playlistView.sort.position' }))
  }

  it('shows drag handles in position sort mode', async () => {
    renderWithProviders()
    await switchToPositionSort()

    expect(screen.getAllByRole('button', { name: /playlistView\.reorderVideo/ })).toHaveLength(3)
  })

  it('blocks dragStart while videoIds fetch is in progress', async () => {
    mockVideoIdsFetching = true
    renderWithProviders()
    await switchToPositionSort()

    const handles = screen.getAllByRole('button', { name: /playlistView\.reorderVideo/ })
    const items = Array.from(document.querySelectorAll('[data-reorder-item="true"]'))

    fireEvent.dragStart(handles[0])

    expect(items[0]).not.toHaveAttribute('data-drag-origin', 'true')
  })

  it('shifts impacted items while dragging toward an upper position', async () => {
    renderWithProviders()
    await switchToPositionSort()

    const handles = screen.getAllByRole('button', { name: /playlistView\.reorderVideo/ })
    const items = Array.from(document.querySelectorAll('[data-reorder-item="true"]'))

    fireEvent.dragStart(handles[2])
    fireEvent.dragOver(items[0] as HTMLElement)

    expect(items[0]).toHaveAttribute('data-preview-shift', 'down')
    expect(items[1]).toHaveAttribute('data-preview-shift', 'down')
  })

  it('calls reorderVideos with correct videoIds after drop', async () => {
    renderWithProviders()
    await switchToPositionSort()

    const handles = screen.getAllByRole('button', { name: /playlistView\.reorderVideo/ })
    const items = Array.from(document.querySelectorAll('[data-reorder-item="true"]'))

    fireEvent.dragStart(handles[0])
    fireEvent.dragOver(items[1] as HTMLElement)
    fireEvent.drop(items[1] as HTMLElement)

    await waitFor(() => {
      expect(mockReorderVideos).toHaveBeenCalledWith(
        { playlistSlug: 'test-playlist', videoIds: [100, 300, 200] },
        expect.any(Object),
      )
    })
  })

  it('calls reorderVideos after dragEnd when no drop event was handled', async () => {
    renderWithProviders()
    await switchToPositionSort()

    const handles = screen.getAllByRole('button', { name: /playlistView\.reorderVideo/ })
    const items = Array.from(document.querySelectorAll('[data-reorder-item="true"]'))

    fireEvent.dragStart(handles[0])
    fireEvent.dragOver(items[1] as HTMLElement)
    fireEvent.dragEnd(handles[0])

    await waitFor(() => {
      expect(mockReorderVideos).toHaveBeenCalledWith(
        { playlistSlug: 'test-playlist', videoIds: [100, 300, 200] },
        expect.any(Object),
      )
    })
  })

  it('cancels reorder when dragging back over the source before drop', async () => {
    renderWithProviders()
    await switchToPositionSort()

    const handles = screen.getAllByRole('button', { name: /playlistView\.reorderVideo/ })
    const items = Array.from(document.querySelectorAll('[data-reorder-item="true"]'))

    fireEvent.dragStart(handles[0])
    fireEvent.dragOver(items[1] as HTMLElement)
    fireEvent.dragOver(items[0] as HTMLElement)
    fireEvent.drop(items[0] as HTMLElement)

    await act(async () => {
      await Promise.resolve()
    })
    expect(mockReorderVideos).not.toHaveBeenCalled()
  })

  it('delays keyboard reorder briefly to show preview', async () => {
    renderWithProviders()
    await switchToPositionSort()

    const handles = screen.getAllByRole('button', { name: /playlistView\.reorderVideo/ })
    fireEvent.keyDown(handles[0], { key: 'ArrowDown' })

    expect(mockReorderVideos).not.toHaveBeenCalled()

    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 140))
    })

    await waitFor(() => {
      expect(mockReorderVideos).toHaveBeenCalledWith(
        { playlistSlug: 'test-playlist', videoIds: [100, 300, 200] },
        expect.any(Object),
      )
    })
  })

  it('pushes error toast when videoIds refetch fails', async () => {
    mockVideoIdsRefetch.mockResolvedValue({ data: undefined })
    renderWithProviders()
    await switchToPositionSort()

    const handles = screen.getAllByRole('button', { name: /playlistView\.reorderVideo/ })
    const items = Array.from(document.querySelectorAll('[data-reorder-item="true"]'))

    fireEvent.dragStart(handles[0])
    fireEvent.dragOver(items[1] as HTMLElement)
    fireEvent.drop(items[1] as HTMLElement)

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('common.error', 'error')
    })
    expect(mockReorderVideos).not.toHaveBeenCalled()
  })

  it('applies the hover surface class on the inner playlist item content', async () => {
    renderWithProviders()
    await switchToPositionSort()

    const items = Array.from(document.querySelectorAll('[data-reorder-item="true"]'))
    const content = items[0]?.firstElementChild

    expect(content?.className).toContain('videoItemContent')
  })
})

describe('PlaylistView — Error handling', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockPlay.mockReset()
    mockAddToQueue.mockReset()
    mockSetQueue.mockReset()
    mockTogglePlayback.mockReset()
    mockCurrentVideo = null
    mockIsPlaying = false
    mockPlayerState = 'hidden'
    mockQueueLength = 0
    mockQueueItems = []
    mockQueueSourceName = null
    mockAddVideo.mockReset()
    mockVideoIdsFetching = false
    mockUseInfinitePlaylistReturn = {
      videos: [],
      playlist: undefined,
      isLoading: false,
      error: new Error('fetch failed'),
      hasNextPage: false,
      fetchNextPage: vi.fn(),
      isFetchingNextPage: false,
    }
  })

  it('shows skeleton on error', () => {
    renderWithProviders()
    expect(screen.getByTestId('playlist-skeleton-side-panel')).toBeInTheDocument()
  })

  it('pushes error toast when error occurs', () => {
    renderWithProviders()
    expect(mockPush).toHaveBeenCalledWith('playlistView.loadError', 'error')
  })

  it('does not show inline error div', () => {
    renderWithProviders()
    expect(screen.queryByText('playlistView.error')).not.toBeInTheDocument()
  })
})

describe('PlaylistView — Move video', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockMoveVideo.mockReset()
    mockAddVideo.mockReset()
    mockCurrentVideo = null
    mockIsPlaying = false
    mockPlayerState = 'hidden'
    mockQueueLength = 0
    mockQueueItems = []
    mockQueueSourceName = null
    mockVideoIdsFetching = false
    mockUseInfinitePlaylistReturn = {
      videos: mockVideos,
      playlist: mockPlaylistMeta,
      isLoading: false,
      error: null,
      hasNextPage: false,
      fetchNextPage: vi.fn(),
      isFetchingNextPage: false,
    }
  })

  async function openContextMenuForFirstVideo() {
    const user = userEvent.setup()
    renderWithProviders()
    const menuButtons = screen.getAllByRole('button', {
      name: (name) => name.startsWith('playlistView.videoOptionsAriaLabel'),
    })
    await user.click(menuButtons[0])
    return user
  }

  it('moveToFirst calls API with direction last (display is descending)', async () => {
    const user = await openContextMenuForFirstVideo()
    await user.click(await screen.findByText('playlistView.contextMenu.moveToFirst'))

    expect(mockMoveVideo).toHaveBeenCalledWith(
      expect.objectContaining({ direction: 'last' }),
      expect.any(Object),
    )
  })

  it('moveToLast calls API with direction first (display is descending)', async () => {
    const user = await openContextMenuForFirstVideo()
    await user.click(await screen.findByText('playlistView.contextMenu.moveToLast'))

    expect(mockMoveVideo).toHaveBeenCalledWith(
      expect.objectContaining({ direction: 'first' }),
      expect.any(Object),
    )
  })

  it('opens the video options menu toward the right of the three-dot button', async () => {
    const user = userEvent.setup()
    const measureElement = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    measureElement.mockReturnValue({
      top: 0,
      right: 0,
      bottom: 120,
      left: 0,
      width: 315,
      height: 200,
      x: 0,
      y: 0,
      toJSON: () => undefined,
    } as DOMRect)
    renderWithProviders()

    const menuButton = screen.getAllByRole('button', {
      name: (name) => name.startsWith('playlistView.videoOptionsAriaLabel'),
    })[0]
    menuButton.getBoundingClientRect = () =>
      ({
        top: 80,
        right: 396,
        bottom: 120,
        left: 360,
        width: 36,
        height: 40,
        x: 360,
        y: 80,
        toJSON: () => undefined,
      }) as DOMRect

    try {
      await user.click(menuButton)

      expect(screen.getByRole('menu')).toHaveStyle({ left: '360px' })
    } finally {
      measureElement.mockRestore()
    }
  })
})

describe('PlaylistView — Playback', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockPlay.mockReset()
    mockSetQueue.mockReset()
    mockTogglePlayback.mockReset()
    mockCurrentVideo = null
    mockIsPlaying = false
    mockPlayerState = 'hidden'
    mockQueueLength = 0
    mockQueueItems = []
    mockQueueSourceName = null
    mockAddVideo.mockReset()
    mockVideoIdsFetching = false
    mockFetchQuery.mockReset()
    mockFetchQuery.mockResolvedValue({
      videos: mockFullVideos,
      page: 1,
      totalPages: 1,
      total: mockFullVideos.length,
    })
    mockUseInfinitePlaylistReturn = {
      videos: mockVideos.slice(0, 2),
      playlist: mockPlaylistMeta,
      isLoading: false,
      error: null,
      hasNextPage: false,
      fetchNextPage: vi.fn(),
      isFetchingNextPage: false,
    }
  })

  it('play all fetches full playlist and plays first video', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const [, playAllButton] = screen.getAllByRole('button', {
      name: 'playlistView.playAllAriaLabel',
    })
    await user.click(playAllButton)

    await waitFor(() => {
      expect(mockSetQueue).toHaveBeenCalledWith(
        mockFullVideos.map((item) => item.video),
        'Test Playlist',
        'test-playlist',
        expect.objectContaining({
          sort: 'dateAddedNewest',
          page: 1,
          hasMore: false,
          total: mockFullVideos.length,
        }),
      )
      expect(mockPlay).toHaveBeenCalledWith(mockFullVideos[0].video)
    })
  })

  it('renders playlist actions as a single row with play-all, add, edit, and options buttons', () => {
    renderWithProviders()

    const optionsButton = screen.getByRole('button', { name: 'playlistView.optionsAriaLabel' })
    expect(optionsButton.querySelector('[data-icon="more-vert"]')).toBeInTheDocument()

    const addButton = screen.getByRole('button', { name: 'playlistView.addVideoMenuItem' })
    expect(addButton).toBeInTheDocument()

    const editButton = screen.getByRole('button', { name: 'playlistView.renameAriaLabel' })
    expect(editButton).toBeInTheDocument()

    expect(
      screen.queryByRole('button', { name: 'playlistView.shuffleAriaLabel' }),
    ).not.toBeInTheDocument()

    const playAllButton = screen
      .getAllByRole('button', { name: 'playlistView.playAllAriaLabel' })
      .find((button) => button.parentElement === optionsButton.parentElement)
    expect(playAllButton).toBeDefined()
    expect(playAllButton).toHaveTextContent('playlistView.playAllText')
  })

  it('shows playlist update date next to the video count', () => {
    renderWithProviders()

    expect(screen.getByText('playlistView.videoCount • relativeDate.years')).toBeInTheDocument()
  })

  it('play all shows error toast on fetch failure', async () => {
    mockFetchQuery.mockRejectedValue(new Error('network error'))
    const user = userEvent.setup()
    renderWithProviders()

    const [, playAllButton] = screen.getAllByRole('button', {
      name: 'playlistView.playAllAriaLabel',
    })
    await user.click(playAllButton)

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('common.error', 'error')
    })
    expect(mockSetQueue).not.toHaveBeenCalled()
  })

  it('clicking a video sets queue and plays that video', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const playButtons = screen.getAllByRole('button', {
      name: (name) => name.startsWith('playlistView.playVideoAriaLabel'),
    })
    await user.click(playButtons[1])

    expect(capturedInfinitePlaylistSort).toBe('dateAddedNewest')
    expect(mockSetQueue).toHaveBeenCalledWith(
      mockVideos.slice(0, 2).map((item) => item.video),
      'Test Playlist',
      'test-playlist',
      expect.objectContaining({ sort: 'dateAddedNewest', page: 1, hasMore: false, total: 3 }),
    )
    expect(mockPlay).toHaveBeenCalledWith(mockVideos[1].video)
  })

  it('rebuilds the queue when the sort order changes between launches', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const playButtons = () =>
      screen.getAllByRole('button', {
        name: (name) => name.startsWith('playlistView.playVideoAriaLabel'),
      })

    await user.click(playButtons()[0])
    await waitFor(() => expect(mockSetQueue).toHaveBeenCalledTimes(1))
    expect(capturedInfinitePlaylistSort).toBe('dateAddedNewest')

    mockPlayerState = 'mini'
    mockQueueItems = mockFullVideos.map((item) => ({ id: item.video.id }))

    await user.click(screen.getByRole('button', { name: 'playlistView.sortAriaLabel' }))
    await user.click(screen.getByText('playlistView.sort.publishedNewest'))

    await user.click(playButtons()[0])
    await waitFor(() => expect(mockSetQueue).toHaveBeenCalledTimes(2))
    expect(capturedInfinitePlaylistSort).toBe('publishedNewest')
  })

  it('jumps in place without rebuilding when the active queue matches the view', async () => {
    const user = userEvent.setup()
    mockPlayerState = 'mini'
    renderWithProviders()

    const playButtons = () =>
      screen.getAllByRole('button', {
        name: (name) => name.startsWith('playlistView.playVideoAriaLabel'),
      })

    await user.click(playButtons()[0])
    await waitFor(() => expect(mockSetQueue).toHaveBeenCalledTimes(1))

    mockQueueItems = mockFullVideos.map((item) => ({ id: item.video.id }))
    mockPlay.mockClear()

    await user.click(playButtons()[1])

    expect(mockSetQueue).toHaveBeenCalledTimes(1)
    expect(mockPlay).toHaveBeenCalledWith(mockVideos[1].video)
  })

  it('shows the now playing overlay on the active video thumbnail', () => {
    mockCurrentVideo = mockVideos[1].video
    mockIsPlaying = true

    renderWithProviders()

    expect(screen.getByText('player.nowPlaying')).toBeInTheDocument()
  })

  it('clicking the active video thumbnail toggles playback', async () => {
    const user = userEvent.setup()
    mockCurrentVideo = mockVideos[1].video

    renderWithProviders()

    await user.click(screen.getByRole('button', { name: 'player.resumeVideo' }))

    expect(mockTogglePlayback).toHaveBeenCalledTimes(1)
    expect(mockSetQueue).not.toHaveBeenCalled()
    expect(mockPlay).not.toHaveBeenCalled()
  })

  it('clicking the metadata line plays the playlist video', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    await user.click(screen.getAllByText(/videoCard\.viewCountK • relativeDate\./)[1])

    expect(mockSetQueue).toHaveBeenCalledWith(
      mockVideos.slice(0, 2).map((item) => item.video),
      'Test Playlist',
      'test-playlist',
      expect.objectContaining({ sort: 'dateAddedNewest', page: 1, hasMore: false, total: 3 }),
    )
    expect(mockPlay).toHaveBeenCalledWith(mockVideos[1].video)
  })

  it('clicking the channel does not play the playlist video', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    await user.click(screen.getAllByRole('button', { name: 'Test Channel' })[0])

    expect(mockSetQueue).not.toHaveBeenCalled()
    expect(mockPlay).not.toHaveBeenCalled()
    expect(mockTogglePlayback).not.toHaveBeenCalled()
  })

  it('does not nest the channel button inside the row play button', () => {
    renderWithProviders()

    const channelButton = screen.getAllByRole('button', { name: 'Test Channel' })[0]

    expect(channelButton.parentElement?.closest('button')).toBeNull()
  })

  it('shows view count and publication date on the line after the channel', () => {
    renderWithProviders()

    const meta = screen.getAllByText(/videoCard\.viewCountK • relativeDate\./)[0]

    expect(meta.previousElementSibling).toHaveTextContent('Test Channel')
    expect(meta.textContent?.startsWith('•')).toBe(false)
    expect(meta).toBeInTheDocument()
    expect(screen.queryByText(/ · /)).not.toBeInTheDocument()
  })
})

describe('PlaylistView — Remove from playlist', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockRemoveVideo.mockReset()
    mockAddVideo.mockReset()
    mockCurrentVideo = null
    mockIsPlaying = false
    mockPlayerState = 'hidden'
    mockQueueLength = 0
    mockQueueItems = []
    mockQueueSourceName = null
    mockVideoIdsFetching = false
    mockVideoIdsRefetch.mockResolvedValue({ data: { ids: [300, 200, 100] } })
    mockUseInfinitePlaylistReturn = {
      videos: mockVideos,
      playlist: mockPlaylistMeta,
      isLoading: false,
      error: null,
      hasNextPage: false,
      fetchNextPage: vi.fn(),
      isFetchingNextPage: false,
    }
  })

  async function openContextMenuForFirstVideo() {
    const user = userEvent.setup()
    renderWithProviders()
    const menuButtons = screen.getAllByRole('button', {
      name: (name) => name.startsWith('playlistView.videoOptionsAriaLabel'),
    })
    await user.click(menuButtons[0])
    return user
  }

  it('pushes removedFromPlaylist toast with undo action on successful remove', async () => {
    const user = await openContextMenuForFirstVideo()
    await user.click(await screen.findByText(/playlistView\.contextMenu\.removeFromPlaylist/))

    const [, options] = mockRemoveVideo.mock.calls[0]
    act(() => options.onSuccess())

    expect(mockPush).toHaveBeenCalledWith(
      'toast.removedFromPlaylist',
      'success',
      expect.anything(),
      expect.any(String),
      { label: 'toast.undo', onClick: expect.any(Function) },
      8000,
    )
  })

  it('undo on removedFromPlaylist toast re-adds video to playlist', async () => {
    const user = await openContextMenuForFirstVideo()
    await user.click(await screen.findByText(/playlistView\.contextMenu\.removeFromPlaylist/))

    const [, options] = mockRemoveVideo.mock.calls[0]
    act(() => options.onSuccess())

    const undoFn = mockPush.mock.calls[0][4].onClick
    act(() => undoFn())

    expect(mockAddVideo).toHaveBeenCalledWith(
      expect.objectContaining({ playlistSlug: 'test-playlist' }),
    )
  })
})
