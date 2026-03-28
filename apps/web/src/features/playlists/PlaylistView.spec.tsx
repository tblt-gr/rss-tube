import { render, screen, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { PlaylistView } from './PlaylistView'

const mockPush = vi.fn()

vi.mock('@/stores/toast.store', () => ({
  useToastStore: (selector: (s: { push: typeof mockPush }) => unknown) =>
    selector({ push: mockPush }),
}))

const mockPlay = vi.fn()

vi.mock('@/stores/playerStore', () => ({
  usePlayerStore: (selector: (s: { play: typeof mockPlay }) => unknown) =>
    selector({ play: mockPlay }),
}))

const mockResetThumbnail = vi.fn()
const mockRemoveVideo = vi.fn()
const mockMoveVideo = vi.fn()
const mockSetThumbnail = vi.fn()

const mockPlaylist = {
  id: 1,
  name: 'Test Playlist',
  thumbnailUrl: 'https://example.com/cover.jpg',
  videoCount: 1,
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-01T00:00:00.000Z',
  videos: [
    {
      id: 10,
      playlistId: 1,
      videoId: 100,
      position: 0,
      addedAt: '2024-01-01T00:00:00.000Z',
      video: {
        id: 100,
        youtubeId: 'abc12345678',
        channelId: 1,
        channelName: 'Test Channel',
        channelYoutubeUrl: 'https://www.youtube.com/channel/UCtest',
        title: 'Test Video',
        description: null,
        thumbnailUrl: 'https://i3.ytimg.com/vi/abc12345678/mqdefault.jpg',
        publishedAt: '2024-01-01T00:00:00.000Z',
        duration: null,
        isHidden: false,
        isShort: false,
        isLive: false,
        watchedAt: null,
        savedPosition: null,
        createdAt: '2024-01-01T00:00:00.000Z',
      },
    },
  ],
}

vi.mock('@/api/playlists', () => ({
  usePlaylist: () => ({
    data: mockPlaylist,
    isLoading: false,
    isError: false,
  }),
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
    mockResetThumbnail.mockReset()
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
