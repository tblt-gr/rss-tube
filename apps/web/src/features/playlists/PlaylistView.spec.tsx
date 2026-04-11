import { render, screen, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { PlaylistView } from './PlaylistView'

const mockPush = vi.fn()

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: typeof mockPush }) => unknown) =>
    selector({ push: mockPush }),
}))

const mockPlay = vi.fn()
const mockAddToQueue = vi.fn()
const mockSetQueue = vi.fn()

vi.mock('@/stores/player-store', () => ({
  usePlayerStore: (
    selector: (s: {
      play: typeof mockPlay
      addToQueue: typeof mockAddToQueue
      setQueue: typeof mockSetQueue
    }) => unknown,
  ) => selector({ play: mockPlay, addToQueue: mockAddToQueue, setQueue: mockSetQueue }),
}))

const mockResetThumbnail = vi.fn()
const mockRemoveVideo = vi.fn()
const mockMoveVideo = vi.fn()
const mockSetThumbnail = vi.fn()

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
    title,
    description: null,
    thumbnailUrl: `https://i3.ytimg.com/vi/vid${id}2345678/mqdefault.jpg`,
    publishedAt,
    duration: null,
    isHidden: false,
    isShort: false,
    isLive: false,
    watchedAt: null,
    savedPosition: null,
    createdAt: '2024-01-01T00:00:00.000Z',
  },
})

const mockPlaylist = {
  id: 1,
  name: 'Test Playlist',
  thumbnailUrl: 'https://example.com/cover.jpg',
  videoCount: 3,
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-01T00:00:00.000Z',
  videos: [
    makeVideo(1, 'Alpha Video', '2024-01-01T00:00:00.000Z', '2024-03-01T00:00:00.000Z', 0),
    makeVideo(2, 'Beta Video', '2024-03-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z', 1),
    makeVideo(3, 'Gamma Video', '2024-02-01T00:00:00.000Z', '2024-02-01T00:00:00.000Z', 2),
  ],
}

let mockUsePlaylistReturn: { data: typeof mockPlaylist | undefined; isLoading: boolean; error: Error | null } = {
  data: mockPlaylist,
  isLoading: false,
  error: null,
}

vi.mock('@/api/playlists', () => ({
  usePlaylist: () => mockUsePlaylistReturn,
  useRemoveVideoFromPlaylist: () => ({ mutate: mockRemoveVideo }),
  useMoveVideoInPlaylist: () => ({ mutate: mockMoveVideo }),
  useSetPlaylistThumbnail: () => ({ mutate: mockSetThumbnail }),
  useResetPlaylistThumbnail: () => ({ mutate: mockResetThumbnail }),
}))

function renderWithProviders() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/playlists/1']}>
        <Routes>
          <Route path="/playlists/:id" element={<PlaylistView />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('PlaylistView — Reset thumbnail menu item', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockPlay.mockReset()
    mockAddToQueue.mockReset()
    mockSetQueue.mockReset()
    mockResetThumbnail.mockReset()
    mockUsePlaylistReturn = { data: mockPlaylist, isLoading: false, error: null }
  })

  it('shows "Reset thumbnail" menu item when thumbnailUrl is set', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const optionsButton = screen.getByRole('button', { name: 'playlistView.optionsAriaLabel' })
    await user.click(optionsButton)

    expect(screen.getByText('playlistView.resetThumbnail')).toBeInTheDocument()
  })

  it('does not show "Reset thumbnail" menu item when thumbnailUrl is null', async () => {
    const user = userEvent.setup()
    const originalThumbnailUrl = mockPlaylist.thumbnailUrl
    mockPlaylist.thumbnailUrl = null as unknown as string

    renderWithProviders()

    const optionsButton = screen.getByRole('button', { name: 'playlistView.optionsAriaLabel' })
    await user.click(optionsButton)

    expect(screen.queryByText('playlistView.resetThumbnail')).not.toBeInTheDocument()

    mockPlaylist.thumbnailUrl = originalThumbnailUrl
  })

  it('calls resetThumbnail and closes menu on click', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const optionsButton = screen.getByRole('button', { name: 'playlistView.optionsAriaLabel' })
    await user.click(optionsButton)

    const resetButton = screen.getByText('playlistView.resetThumbnail')
    await user.click(resetButton)

    expect(mockResetThumbnail).toHaveBeenCalledWith(
      { playlistId: 1 },
      expect.any(Object),
    )
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('pushes thumbnailReset toast on success', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const optionsButton = screen.getByRole('button', { name: 'playlistView.optionsAriaLabel' })
    await user.click(optionsButton)

    const resetButton = screen.getByText('playlistView.resetThumbnail')
    await user.click(resetButton)

    const [, options] = mockResetThumbnail.mock.calls[0]
    act(() => options.onSuccess())

    expect(mockPush).toHaveBeenCalledWith('toast.thumbnailReset')
  })
})

describe('PlaylistView — Sort', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockPlay.mockReset()
    mockAddToQueue.mockReset()
    mockSetQueue.mockReset()
    mockUsePlaylistReturn = { data: mockPlaylist, isLoading: false, error: null }
  })

  it('renders a sort button', () => {
    renderWithProviders()
    expect(screen.getByRole('button', { name: 'playlistView.sortAriaLabel' })).toBeInTheDocument()
  })

  it('opens sort menu when sort button is clicked', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const sortButton = screen.getByRole('button', { name: 'playlistView.sortAriaLabel' })
    await user.click(sortButton)

    expect(screen.getByRole('menu', { name: 'playlistView.sortAriaLabel' })).toBeInTheDocument()
  })

  it('displays all 4 sort options', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const sortButton = screen.getByRole('button', { name: 'playlistView.sortAriaLabel' })
    await user.click(sortButton)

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
  })

  it('closes sort menu when a sort option is selected', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const sortButton = screen.getByRole('button', { name: 'playlistView.sortAriaLabel' })
    await user.click(sortButton)
    await user.click(screen.getByRole('menuitemradio', { name: 'playlistView.sort.dateAddedNewest' }))

    expect(screen.queryByRole('menu', { name: 'playlistView.sortAriaLabel' })).not.toBeInTheDocument()
  })

  it('sorts videos by date added (newest first)', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    // Default order is: Alpha (addedAt Jan), Beta (addedAt Mar), Gamma (addedAt Feb)
    // After sort "date added newest": Beta (Mar), Gamma (Feb), Alpha (Jan)
    const sortButton = screen.getByRole('button', { name: 'playlistView.sortAriaLabel' })
    await user.click(sortButton)
    await user.click(screen.getByRole('menuitemradio', { name: 'playlistView.sort.dateAddedNewest' }))

    const titles = screen.getAllByText(/Alpha Video|Beta Video|Gamma Video/).map((el) => el.textContent)
    expect(titles[0]).toBe('Beta Video')
    expect(titles[1]).toBe('Gamma Video')
    expect(titles[2]).toBe('Alpha Video')
  })

  it('sorts videos by date added (oldest first)', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    // After sort "date added oldest": Alpha (Jan), Gamma (Feb), Beta (Mar)
    const sortButton = screen.getByRole('button', { name: 'playlistView.sortAriaLabel' })
    await user.click(sortButton)
    await user.click(screen.getByRole('menuitemradio', { name: 'playlistView.sort.dateAddedOldest' }))

    const titles = screen.getAllByText(/Alpha Video|Beta Video|Gamma Video/).map((el) => el.textContent)
    expect(titles[0]).toBe('Alpha Video')
    expect(titles[1]).toBe('Gamma Video')
    expect(titles[2]).toBe('Beta Video')
  })

  it('sorts videos by publication date (newest first)', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    // publishedAt: Alpha (Mar 2024), Gamma (Feb 2024), Beta (Jan 2024)
    // Newest first: Alpha, Gamma, Beta
    const sortButton = screen.getByRole('button', { name: 'playlistView.sortAriaLabel' })
    await user.click(sortButton)
    await user.click(screen.getByRole('menuitemradio', { name: 'playlistView.sort.publishedNewest' }))

    const titles = screen.getAllByText(/Alpha Video|Beta Video|Gamma Video/).map((el) => el.textContent)
    expect(titles[0]).toBe('Alpha Video')
    expect(titles[1]).toBe('Gamma Video')
    expect(titles[2]).toBe('Beta Video')
  })

  it('sorts videos by publication date (oldest first)', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    // Oldest first: Beta (Jan), Gamma (Feb), Alpha (Mar)
    const sortButton = screen.getByRole('button', { name: 'playlistView.sortAriaLabel' })
    await user.click(sortButton)
    await user.click(screen.getByRole('menuitemradio', { name: 'playlistView.sort.publishedOldest' }))

    const titles = screen.getAllByText(/Alpha Video|Beta Video|Gamma Video/).map((el) => el.textContent)
    expect(titles[0]).toBe('Beta Video')
    expect(titles[1]).toBe('Gamma Video')
    expect(titles[2]).toBe('Alpha Video')
  })

  it('does not modify the underlying playlist data when sorting', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const originalPositions = mockPlaylist.videos.map((v) => v.position)

    const sortButton = screen.getByRole('button', { name: 'playlistView.sortAriaLabel' })
    await user.click(sortButton)
    await user.click(screen.getByRole('menuitemradio', { name: 'playlistView.sort.dateAddedNewest' }))

    expect(mockPlaylist.videos.map((v) => v.position)).toEqual(originalPositions)
  })

  it('closes sort menu when clicking outside', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const sortButton = screen.getByRole('button', { name: 'playlistView.sortAriaLabel' })
    await user.click(sortButton)

    expect(screen.getByRole('menu', { name: 'playlistView.sortAriaLabel' })).toBeInTheDocument()

    await user.click(document.body)

    expect(screen.queryByRole('menu', { name: 'playlistView.sortAriaLabel' })).not.toBeInTheDocument()
  })
})

describe('PlaylistView — Error handling', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockPlay.mockReset()
    mockAddToQueue.mockReset()
    mockSetQueue.mockReset()
    mockUsePlaylistReturn = { data: undefined, isLoading: false, error: new Error('fetch failed') }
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
    mockUsePlaylistReturn = { data: mockPlaylist, isLoading: false, error: null }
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
})

describe('PlaylistView — Playback', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockPlay.mockReset()
    mockSetQueue.mockReset()
    mockUsePlaylistReturn = { data: mockPlaylist, isLoading: false, error: null }
  })

  it('play all loads entire playlist as queue (descending) and plays first displayed video', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const playAllButton = screen.getByRole('button', { name: 'playlistView.playAllAriaLabel' })
    await user.click(playAllButton)

    // Videos are sorted by position descending: positions 2, 1, 0
    const sortedVideos = [...mockPlaylist.videos]
      .sort((a, b) => b.position - a.position)
      .map((item) => item.video)
    expect(mockSetQueue).toHaveBeenCalledWith(sortedVideos)
    expect(mockPlay).toHaveBeenCalledWith(sortedVideos[0])
  })

  it('clicking a video loads entire playlist as queue and plays that video', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    // Descending order: [position 2 = Gamma, position 1 = Beta, position 0 = Alpha]
    // playButtons[1] is Beta Video (position 1)
    const sortedVideos = [...mockPlaylist.videos]
      .sort((a, b) => b.position - a.position)
      .map((item) => item.video)
    const playButtons = screen.getAllByRole('button', {
      name: (name) => name.startsWith('playlistView.playVideoAriaLabel'),
    })
    await user.click(playButtons[1])

    expect(mockSetQueue).toHaveBeenCalledWith(sortedVideos)
    expect(mockPlay).toHaveBeenCalledWith(sortedVideos[1])
  })
})
