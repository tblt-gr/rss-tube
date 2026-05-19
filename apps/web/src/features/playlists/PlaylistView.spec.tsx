import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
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
const mockTogglePlayback = vi.fn()
let mockCurrentVideo: { id: number } | null = null
let mockIsPlaying = false

vi.mock('@/stores/player-store', () => ({
  usePlayerStore: (
    selector: (s: {
      play: typeof mockPlay
      addToQueue: typeof mockAddToQueue
      setQueue: typeof mockSetQueue
      currentVideo: typeof mockCurrentVideo
      isPlaying: boolean
      togglePlayback: typeof mockTogglePlayback
    }) => unknown,
  ) =>
    selector({
      play: mockPlay,
      addToQueue: mockAddToQueue,
      setQueue: mockSetQueue,
      currentVideo: mockCurrentVideo,
      isPlaying: mockIsPlaying,
      togglePlayback: mockTogglePlayback,
    }),
}))

vi.mock('@/hooks/use-channel-navigate-with-subscribe-check', () => ({
  useChannelNavigateWithSubscribeCheck: () => ({
    navigateToChannel: vi.fn(),
    pendingChannel: null,
    clearPendingChannel: vi.fn(),
  }),
}))

const mockResetThumbnail = vi.fn()
const mockRemoveVideo = vi.fn()
const mockMoveVideo = vi.fn()
const mockSetThumbnail = vi.fn()
const mockReorderVideos = vi.fn()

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

const mockPlaylist = {
  id: 1,
  slug: 'test-playlist',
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

let mockUsePlaylistReturn: {
  data: typeof mockPlaylist | undefined
  isLoading: boolean
  error: Error | null
} = {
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
  useReorderPlaylistVideos: () => ({ mutate: mockReorderVideos }),
}))

function renderWithProviders() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter
        initialEntries={['/playlists/test-playlist']}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <Routes>
          <Route path="/playlists/:slug" element={<PlaylistView />} />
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
    mockTogglePlayback.mockReset()
    mockCurrentVideo = null
    mockIsPlaying = false
    mockResetThumbnail.mockReset()
    mockReorderVideos.mockReset()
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
      { playlistSlug: 'test-playlist' },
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
    mockTogglePlayback.mockReset()
    mockCurrentVideo = null
    mockIsPlaying = false
    mockUsePlaylistReturn = { data: mockPlaylist, isLoading: false, error: null }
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

    expect(sortButton.textContent).toBe('playlistView.sortAriaLabel')
    expect(icon).toBe(sortButton.lastElementChild)
    expect(path).toHaveAttribute('d', 'M18.707 8.793a1 1 0 00-1.414 0L12 14.086 6.707 8.793a1 1 0 10-1.414 1.414L12 16.914l6.707-6.707a1 1 0 000-1.414Z')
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
    await user.click(
      screen.getByRole('menuitemradio', { name: 'playlistView.sort.dateAddedNewest' }),
    )

    expect(
      screen.queryByRole('menu', { name: 'playlistView.sortAriaLabel' }),
    ).not.toBeInTheDocument()
  })

  it('sorts videos by date added (newest first)', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const sortButton = screen.getByRole('button', { name: 'playlistView.sortAriaLabel' })
    await user.click(sortButton)
    await user.click(
      screen.getByRole('menuitemradio', { name: 'playlistView.sort.dateAddedNewest' }),
    )

    const titles = screen
      .getAllByText(/Alpha Video|Beta Video|Gamma Video/)
      .map((el) => el.textContent)
    expect(titles[0]).toBe('Beta Video')
    expect(titles[1]).toBe('Gamma Video')
    expect(titles[2]).toBe('Alpha Video')
  })

  it('sorts videos by date added (oldest first)', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const sortButton = screen.getByRole('button', { name: 'playlistView.sortAriaLabel' })
    await user.click(sortButton)
    await user.click(
      screen.getByRole('menuitemradio', { name: 'playlistView.sort.dateAddedOldest' }),
    )

    const titles = screen
      .getAllByText(/Alpha Video|Beta Video|Gamma Video/)
      .map((el) => el.textContent)
    expect(titles[0]).toBe('Alpha Video')
    expect(titles[1]).toBe('Gamma Video')
    expect(titles[2]).toBe('Beta Video')
  })

  it('sorts videos by publication date (newest first)', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const sortButton = screen.getByRole('button', { name: 'playlistView.sortAriaLabel' })
    await user.click(sortButton)
    await user.click(
      screen.getByRole('menuitemradio', { name: 'playlistView.sort.publishedNewest' }),
    )

    const titles = screen
      .getAllByText(/Alpha Video|Beta Video|Gamma Video/)
      .map((el) => el.textContent)
    expect(titles[0]).toBe('Alpha Video')
    expect(titles[1]).toBe('Gamma Video')
    expect(titles[2]).toBe('Beta Video')
  })

  it('sorts videos by publication date (oldest first)', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const sortButton = screen.getByRole('button', { name: 'playlistView.sortAriaLabel' })
    await user.click(sortButton)
    await user.click(
      screen.getByRole('menuitemradio', { name: 'playlistView.sort.publishedOldest' }),
    )

    const titles = screen
      .getAllByText(/Alpha Video|Beta Video|Gamma Video/)
      .map((el) => el.textContent)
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
    await user.click(
      screen.getByRole('menuitemradio', { name: 'playlistView.sort.dateAddedNewest' }),
    )

    expect(mockPlaylist.videos.map((v) => v.position)).toEqual(originalPositions)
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

describe('PlaylistView — Reorder preview', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockPlay.mockReset()
    mockAddToQueue.mockReset()
    mockSetQueue.mockReset()
    mockTogglePlayback.mockReset()
    mockCurrentVideo = null
    mockIsPlaying = false
    mockReorderVideos.mockReset()
    mockUsePlaylistReturn = { data: mockPlaylist, isLoading: false, error: null }
  })

  it('shifts impacted items while dragging toward an upper position', () => {
    renderWithProviders()

    const handles = screen.getAllByRole('button', { name: /playlistView\.reorderVideo/ })
    const items = Array.from(document.querySelectorAll('[data-reorder-item="true"]'))

    fireEvent.dragStart(handles[2])
    fireEvent.dragOver(items[0] as HTMLElement)

    expect(items[0]).toHaveAttribute('data-preview-shift', 'down')
    expect(items[1]).toHaveAttribute('data-preview-shift', 'down')
  })

  it('delays keyboard reorder briefly to show preview', async () => {
    renderWithProviders()

    const handles = screen.getAllByRole('button', { name: /playlistView\.reorderVideo/ })
    fireEvent.keyDown(handles[0], { key: 'ArrowDown' })

    const items = screen
      .getAllByText(/Alpha Video|Beta Video|Gamma Video/)
      .map(
        (title) => title.closest('div[data-preview-shift]') ?? title.closest('[draggable="true"]'),
      )

    expect(items[1]).toHaveAttribute('data-preview-shift', 'up')
    expect(mockReorderVideos).not.toHaveBeenCalled()

    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 140))
    })

    expect(mockReorderVideos).toHaveBeenCalledWith(
      {
        playlistSlug: 'test-playlist',
        videoIds: [100, 300, 200],
      },
      expect.any(Object),
    )
  })

  it('drops immediately after the hovered next playlist item', () => {
    renderWithProviders()

    const handles = screen.getAllByRole('button', { name: /playlistView\.reorderVideo/ })
    const items = Array.from(document.querySelectorAll('[data-reorder-item="true"]'))

    fireEvent.dragStart(handles[0])
    fireEvent.dragOver(items[1] as HTMLElement)
    fireEvent.drop(items[1] as HTMLElement)

    expect(mockReorderVideos).toHaveBeenCalledWith(
      {
        playlistSlug: 'test-playlist',
        videoIds: [100, 300, 200],
      },
      expect.any(Object),
    )
  })

  it('still drops on the full target item when drag cleanup has run', () => {
    vi.useFakeTimers()
    renderWithProviders()

    const handles = screen.getAllByRole('button', { name: /playlistView\.reorderVideo/ })
    const items = Array.from(document.querySelectorAll('[data-reorder-item="true"]'))
    const dragData = new Map<string, string>()
    const dataTransfer = {
      effectAllowed: '',
      dropEffect: '',
      setData: vi.fn((type: string, value: string) => dragData.set(type, value)),
      getData: vi.fn((type: string) => dragData.get(type) ?? ''),
      setDragImage: vi.fn(),
    }

    try {
      fireEvent.dragStart(handles[0], { dataTransfer })
      fireEvent.dragOver(items[1] as HTMLElement, { dataTransfer })
      fireEvent.dragEnd(handles[0])
      act(() => {
        vi.runOnlyPendingTimers()
      })
      fireEvent.drop(items[1] as HTMLElement, { dataTransfer })

      expect(mockReorderVideos).toHaveBeenCalledWith(
        {
          playlistSlug: 'test-playlist',
          videoIds: [100, 300, 200],
        },
        expect.any(Object),
      )
    } finally {
      vi.useRealTimers()
    }
  })

  it('commits the last hovered target when the drop lands back on the dragged item', () => {
    renderWithProviders()

    const handles = screen.getAllByRole('button', { name: /playlistView\.reorderVideo/ })
    const items = Array.from(document.querySelectorAll('[data-reorder-item="true"]'))

    fireEvent.dragStart(handles[0])
    fireEvent.dragOver(items[1] as HTMLElement)
    fireEvent.drop(items[0] as HTMLElement)

    expect(mockReorderVideos).toHaveBeenCalledWith(
      {
        playlistSlug: 'test-playlist',
        videoIds: [100, 300, 200],
      },
      expect.any(Object),
    )
  })

  it('cancels the pending reorder when dragging back over the source item before drop', () => {
    renderWithProviders()

    const handles = screen.getAllByRole('button', { name: /playlistView\.reorderVideo/ })
    const items = Array.from(document.querySelectorAll('[data-reorder-item="true"]'))

    fireEvent.dragStart(handles[0])
    fireEvent.dragOver(items[1] as HTMLElement)
    fireEvent.dragOver(items[0] as HTMLElement)
    fireEvent.drop(items[0] as HTMLElement)

    expect(mockReorderVideos).not.toHaveBeenCalled()
  })

  it('cancels the pending reorder when dragging back over the source item before dragend', () => {
    renderWithProviders()

    const handles = screen.getAllByRole('button', { name: /playlistView\.reorderVideo/ })
    const items = Array.from(document.querySelectorAll('[data-reorder-item="true"]'))

    fireEvent.dragStart(handles[0])
    fireEvent.dragOver(items[1] as HTMLElement)
    fireEvent.dragOver(items[0] as HTMLElement)
    fireEvent.dragEnd(handles[0])

    expect(mockReorderVideos).not.toHaveBeenCalled()
  })

  it('commits the last hovered target from dragend when no drop event is handled', () => {
    renderWithProviders()

    const handles = screen.getAllByRole('button', { name: /playlistView\.reorderVideo/ })
    const items = Array.from(document.querySelectorAll('[data-reorder-item="true"]'))

    fireEvent.dragStart(handles[0])
    fireEvent.dragOver(items[1] as HTMLElement)
    fireEvent.dragEnd(handles[0])

    expect(mockReorderVideos).toHaveBeenCalledWith(
      {
        playlistSlug: 'test-playlist',
        videoIds: [100, 300, 200],
      },
      expect.any(Object),
    )
  })

  it('applies the hover surface class on the inner playlist item content', () => {
    renderWithProviders()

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
    mockCurrentVideo = null
    mockIsPlaying = false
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
    mockTogglePlayback.mockReset()
    mockCurrentVideo = null
    mockIsPlaying = false
    mockUsePlaylistReturn = { data: mockPlaylist, isLoading: false, error: null }
  })

  it('play all loads entire playlist as queue (descending) and plays first displayed video', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const [, playAllButton] = screen.getAllByRole('button', {
      name: 'playlistView.playAllAriaLabel',
    })
    await user.click(playAllButton)

    const sortedVideos = [...mockPlaylist.videos]
      .sort((a, b) => b.position - a.position)
      .map((item) => item.video)
    expect(mockSetQueue).toHaveBeenCalledWith(sortedVideos, 'Test Playlist')
    expect(mockPlay).toHaveBeenCalledWith(sortedVideos[0])
  })

  it('clicking a video loads entire playlist as queue and plays that video', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const sortedVideos = [...mockPlaylist.videos]
      .sort((a, b) => b.position - a.position)
      .map((item) => item.video)
    const playButtons = screen.getAllByRole('button', {
      name: (name) => name.startsWith('playlistView.playVideoAriaLabel'),
    })
    await user.click(playButtons[1])

    expect(mockSetQueue).toHaveBeenCalledWith(sortedVideos, 'Test Playlist')
    expect(mockPlay).toHaveBeenCalledWith(sortedVideos[1])
  })

  it('shows the now playing overlay on the active video thumbnail', () => {
    mockCurrentVideo = mockPlaylist.videos[1].video
    mockIsPlaying = true

    renderWithProviders()

    expect(screen.getByText('player.nowPlaying')).toBeInTheDocument()
  })

  it('clicking the active video thumbnail toggles playback', async () => {
    const user = userEvent.setup()
    mockCurrentVideo = mockPlaylist.videos[1].video

    renderWithProviders()

    await user.click(screen.getByRole('button', { name: 'player.resumeVideo' }))

    expect(mockTogglePlayback).toHaveBeenCalledTimes(1)
    expect(mockSetQueue).not.toHaveBeenCalled()
    expect(mockPlay).not.toHaveBeenCalled()
  })

  it('clicking the metadata line plays the playlist video', async () => {
    const user = userEvent.setup()
    renderWithProviders()

    const sortedVideos = [...mockPlaylist.videos]
      .sort((a, b) => b.position - a.position)
      .map((item) => item.video)

    await user.click(screen.getAllByText(/videoCard\.viewCountK • relativeDate\./)[1])

    expect(mockSetQueue).toHaveBeenCalledWith(sortedVideos, 'Test Playlist')
    expect(mockPlay).toHaveBeenCalledWith(sortedVideos[1])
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
