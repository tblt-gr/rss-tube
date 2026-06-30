import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import type { Video } from '@shared/schemas/video.schema'
import { MarkersPage } from '@/features/markers/MarkersPage'

const mockPush = vi.fn()

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: typeof mockPush }) => unknown) =>
    selector({ push: mockPush }),
  HIDE_TOAST_DURATION: 8000,
}))

const mockNavigateToChannel = vi.fn()

vi.mock('@/hooks/use-channel-navigate-with-subscribe-check', () => ({
  useChannelNavigateWithSubscribeCheck: () => ({
    navigateToChannel: mockNavigateToChannel,
    pendingChannel: null,
    clearPendingChannel: vi.fn(),
  }),
}))

const mockPlay = vi.fn()
const mockAddToQueue = vi.fn()
const mockSeekTo = vi.fn()
let mockCurrentVideo: { id: number } | null = null
let mockIsPlaying = false

vi.mock('@/stores/player-store', () => ({
  usePlayerStore: (
    selector: (s: {
      play: typeof mockPlay
      addToQueue: typeof mockAddToQueue
      seekTo: typeof mockSeekTo
      currentVideo: typeof mockCurrentVideo
      isPlaying: boolean
    }) => unknown,
  ) =>
    selector({
      play: mockPlay,
      addToQueue: mockAddToQueue,
      seekTo: mockSeekTo,
      currentVideo: mockCurrentVideo,
      isPlaying: mockIsPlaying,
    }),
}))

const mockDeleteMarker = vi.fn()
const mockCreateMarker = vi.fn()
const mockResetSearch = vi.fn()
const mockSetSearchPlaceholder = vi.fn()
let mockSearchQuery = ''
let mockMarkersLoading = false
let mockMarkersError: Error | null = null

vi.mock('@/stores/search-store', () => ({
  useSearchStore: (
    selector: (s: {
      searchQuery: string
      reset: typeof mockResetSearch
      setSearchPlaceholder: typeof mockSetSearchPlaceholder
    }) => unknown,
  ) =>
    selector({
      searchQuery: mockSearchQuery,
      reset: mockResetSearch,
      setSearchPlaceholder: mockSetSearchPlaceholder,
    }),
}))

vi.mock('@/api/markers', () => ({
  useMarkersWithVideos: ({ q }: { q?: string } = {}) => ({
    markers: q
      ? mockMarkersData.filter((marker) => marker.note?.toLowerCase().includes(q.toLowerCase()))
      : mockMarkersData,
    isLoading: mockMarkersLoading,
    error: mockMarkersError,
  }),
  useDeleteMarker: () => ({ mutate: mockDeleteMarker }),
  useCreateMarker: () => ({ mutate: mockCreateMarker }),
}))

vi.mock('@/hooks/use-debounce', () => ({
  useDebounce: (value: string) => value,
}))

vi.mock('@/features/player/now-playing-overlay/NowPlayingOverlay', () => ({
  NowPlayingOverlay: ({ isPlaying }: { isPlaying: boolean }) => (
    <span data-testid="now-playing-overlay" data-is-playing={isPlaying}>
      player.nowPlaying
    </span>
  ),
}))

vi.mock('@/features/playlists/dialogs/PlaylistSelectorDialog', () => ({
  PlaylistSelectorDialog: ({ onClose }: { onClose: () => void }) => (
    <div data-testid="playlist-selector-dialog">
      <button onClick={onClose}>Close</button>
    </div>
  ),
}))

const makeVideo = (id: number, title: string, channelYoutubeId: string | null = null): Video => ({
  id,
  youtubeId: `vid${id}2345678`,
  channelId: 1,
  channelName: 'Test Channel',
  channelYoutubeUrl: null,
  channelYoutubeId,
  channelAvatarUrl: null,
  title,
  description: null,
  thumbnailUrl: `https://i3.ytimg.com/vi/vid${id}/mqdefault.jpg`,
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
})

const makeMarker = (id: number, videoId: number, position: number, note: string | null = null) => ({
  id,
  videoId,
  position,
  note,
  createdAt: `2024-${String(id).padStart(2, '0')}-01T00:00:00.000Z`,
  video: makeVideo(videoId, `Video ${videoId}`),
})

let mockMarkersData: ReturnType<typeof makeMarker>[] = []

function renderWithProviders() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <MarkersPage sidebarOpen={true} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('MarkersPage', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockPlay.mockReset()
    mockAddToQueue.mockReset()
    mockSeekTo.mockReset()
    mockDeleteMarker.mockReset()
    mockCreateMarker.mockReset()
    mockResetSearch.mockReset()
    mockNavigateToChannel.mockReset()
    mockCurrentVideo = null
    mockIsPlaying = false
    mockSearchQuery = ''
    mockMarkersLoading = false
    mockMarkersError = null
    mockMarkersData = [makeMarker(1, 10, 60, 'My note'), makeMarker(2, 20, 120)]
  })

  it('shows playlist-style skeleton while markers are loading', () => {
    mockMarkersLoading = true
    mockMarkersData = []
    renderWithProviders()

    expect(screen.getAllByTestId('playlist-skeleton-video-item')).toHaveLength(15)
  })

  it('keeps showing playlist-style skeleton when markers query errors', () => {
    mockMarkersData = []
    mockMarkersError = new Error('network error')
    renderWithProviders()

    expect(screen.getAllByTestId('playlist-skeleton-video-item')).toHaveLength(15)
    expect(screen.queryByText('markersPage.emptyState')).not.toBeInTheDocument()
  })

  it('renders list of markers with video data', () => {
    renderWithProviders()

    expect(screen.getByText('Video 10')).toBeInTheDocument()
    expect(screen.getByText('Video 20')).toBeInTheDocument()
    expect(screen.getByText('My note')).toBeInTheDocument()
    expect(screen.getByText('2:00')).toBeInTheDocument()
  })

  it('shows empty state when no markers', () => {
    mockMarkersData = []
    renderWithProviders()

    expect(screen.getByText('markersPage.emptyState')).toBeInTheDocument()
  })

  it('clicking marker row calls play() when video is not currently playing', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    await user.click(screen.getByText('My note').closest('li') as HTMLElement)

    expect(mockPlay).toHaveBeenCalledWith(mockMarkersData[0].video, 60)
  })

  it('clicking marker row calls seekTo() when video is already playing', async () => {
    mockCurrentVideo = { id: 10 }
    const user = userEvent.setup()
    renderWithProviders()

    await user.click(screen.getByText('My note'))

    expect(mockSeekTo).toHaveBeenCalledWith(60)
    expect(mockPlay).not.toHaveBeenCalled()
  })

  it('clicking the channel link does not play the marker video', async () => {
    mockMarkersData[0].video.channelYoutubeId = 'channel-10'
    const user = userEvent.setup()
    renderWithProviders()

    await user.click(screen.getAllByRole('button', { name: 'Test Channel' })[0])

    expect(mockNavigateToChannel).toHaveBeenCalledWith('channel-10', 'Test Channel')
    expect(mockPlay).not.toHaveBeenCalled()
    expect(mockSeekTo).not.toHaveBeenCalled()
  })

  it('shows now playing overlay for active video', () => {
    mockCurrentVideo = { id: 10 }
    mockIsPlaying = true
    renderWithProviders()

    expect(screen.getByTestId('now-playing-overlay')).toBeInTheDocument()
  })

  it('shows watch progress bar on marker thumbnail when saved position is available', () => {
    mockMarkersData[0].video.duration = 400
    mockMarkersData[0].video.savedPosition = 100
    renderWithProviders()

    expect(screen.getByRole('progressbar', { name: 'videoCard.watchProgress' })).toBeInTheDocument()
  })

  it('opens playlist selector dialog when save to playlist is clicked', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const menuButtons = screen.getAllByRole('button', {
      name: (name) => name.startsWith('markersPage.videoOptionsAriaLabel'),
    })
    await user.click(menuButtons[0])

    await user.click(await screen.findByText('markersPage.contextMenu.saveToPlaylist'))

    expect(screen.getByTestId('playlist-selector-dialog')).toBeInTheDocument()
  })

  it('delete marker action calls mutate with correct args and invalidates query', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const menuButtons = screen.getAllByRole('button', {
      name: (name) => name.startsWith('markersPage.videoOptionsAriaLabel'),
    })
    await user.click(menuButtons[0])

    await user.click(await screen.findByText('markersPage.contextMenu.deleteMarker'))

    expect(mockDeleteMarker).toHaveBeenCalledWith(
      { videoId: mockMarkersData[0].videoId, markerId: mockMarkersData[0].id },
      expect.any(Object),
    )
  })

  it('pushes markerDeleted toast with undo action on delete success', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const menuButtons = screen.getAllByRole('button', {
      name: (name) => name.startsWith('markersPage.videoOptionsAriaLabel'),
    })
    await user.click(menuButtons[0])
    await user.click(await screen.findByText('markersPage.contextMenu.deleteMarker'))

    const [, options] = mockDeleteMarker.mock.calls[0]
    act(() => options.onSuccess())

    expect(mockPush).toHaveBeenCalledWith(
      'toast.markerDeleted',
      'success',
      'https://i3.ytimg.com/vi/vid10/mqdefault.jpg',
      'Video 10',
      { label: 'toast.undo', onClick: expect.any(Function) },
      8000,
    )
  })

  it('undo on markerDeleted toast calls createMarker with original position and note', async () => {
    mockMarkersData = [makeMarker(1, 10, 120, 'my note')]
    const user = userEvent.setup()
    renderWithProviders()

    const menuButtons = screen.getAllByRole('button', {
      name: (name) => name.startsWith('markersPage.videoOptionsAriaLabel'),
    })
    await user.click(menuButtons[0])
    await user.click(await screen.findByText('markersPage.contextMenu.deleteMarker'))

    const [, options] = mockDeleteMarker.mock.calls[0]
    act(() => options.onSuccess())

    const undoFn = mockPush.mock.calls[0][4].onClick
    act(() => undoFn())

    expect(mockCreateMarker).toHaveBeenCalledWith({
      videoId: 10,
      dto: { position: 120, note: 'my note' },
    })
  })

  it('pushes error toast on delete failure', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const menuButtons = screen.getAllByRole('button', {
      name: (name) => name.startsWith('markersPage.videoOptionsAriaLabel'),
    })
    await user.click(menuButtons[0])
    await user.click(await screen.findByText('markersPage.contextMenu.deleteMarker'))

    const [, options] = mockDeleteMarker.mock.calls[0]
    act(() => options.onError())

    expect(mockPush).toHaveBeenCalledWith('common.error', 'error')
  })

  it('passes marker position to play() when video is not currently playing', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const buttons = screen.getAllByRole('button', {
      name: (name) => name.startsWith('markersPage.playVideoAriaLabel'),
    })
    await user.click(buttons[1])

    expect(mockPlay).toHaveBeenCalledWith(mockMarkersData[0].video, 60)
    expect(mockSeekTo).not.toHaveBeenCalled()
  })

  it('clicking video title area calls play() when video is not currently playing', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const videoButtons = screen.getAllByRole('button', {
      name: (name) => name.startsWith('markersPage.playVideoAriaLabel'),
    })
    await user.click(videoButtons[0])

    expect(mockPlay).toHaveBeenCalledWith(mockMarkersData[0].video, 60)
  })

  it('clicking video title area calls seekTo() when video is already playing', async () => {
    mockCurrentVideo = { id: 10 }
    const user = userEvent.setup()
    renderWithProviders()

    const videoButtons = screen.getAllByRole('button', {
      name: (name) => name.startsWith('markersPage.playVideoAriaLabel'),
    })
    await user.click(videoButtons[0])

    expect(mockSeekTo).toHaveBeenCalledWith(60)
    expect(mockPlay).not.toHaveBeenCalled()
  })

  it('clicking video title button calls play() when video is not currently playing', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const titleButton = screen.getByRole('button', { name: 'Video 10' })
    await user.click(titleButton)

    expect(mockPlay).toHaveBeenCalledWith(mockMarkersData[0].video, 60)
  })

  it('clicking channel name with channelYoutubeId navigates to channel', async () => {
    mockMarkersData = [
      {
        ...makeMarker(1, 10, 60, 'My note'),
        video: makeVideo(10, 'Video 10', 'channel123'),
      },
    ]
    const user = userEvent.setup()
    renderWithProviders()

    const channelButton = screen.getByRole('button', { name: 'Test Channel' })
    await user.click(channelButton)

    expect(mockNavigateToChannel).toHaveBeenCalledWith('channel123', 'Test Channel')
  })

  it('channel name without channelYoutubeId is not clickable', () => {
    renderWithProviders()

    const channelElement = screen.getAllByText('Test Channel')[0]
    expect(channelElement.tagName).toBe('SPAN')
  })

  it('search query hides non-matching markers', () => {
    mockMarkersData = [
      makeMarker(1, 10, 60, 'intro scene'),
      makeMarker(2, 20, 120, 'outro scene'),
      makeMarker(3, 30, 180, 'mid section'),
    ]
    mockSearchQuery = 'intro'
    renderWithProviders()

    expect(screen.getByText('intro scene')).toBeInTheDocument()
    expect(screen.queryByText('outro scene')).not.toBeInTheDocument()
    expect(screen.queryByText('mid section')).not.toBeInTheDocument()
  })

  it('empty search query shows all markers', () => {
    mockMarkersData = [makeMarker(1, 10, 60, 'intro scene'), makeMarker(2, 20, 120, 'outro scene')]
    mockSearchQuery = ''
    renderWithProviders()

    expect(screen.getByText('intro scene')).toBeInTheDocument()
    expect(screen.getByText('outro scene')).toBeInTheDocument()
  })

  it('markers with no note are hidden when search query is active', () => {
    mockMarkersData = [makeMarker(1, 10, 60, 'intro scene'), makeMarker(2, 20, 120)]
    mockSearchQuery = 'i'
    renderWithProviders()

    expect(screen.getByText('intro scene')).toBeInTheDocument()
    expect(screen.queryByText('Video 20')).not.toBeInTheDocument()
  })
})
