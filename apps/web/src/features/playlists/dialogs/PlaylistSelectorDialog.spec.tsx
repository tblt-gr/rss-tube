import { render, screen, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ApiError } from '@/lib/api'
import { PlaylistSelectorDialog } from './PlaylistSelectorDialog'

const mockPush = vi.fn()

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: typeof mockPush }) => unknown) =>
    selector({ push: mockPush }),
  HIDE_TOAST_DURATION: 8000,
}))

const mockPlaylists = [
  {
    id: 1,
    slug: 'watch-later',
    name: 'Watch Later',
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
    videoCount: 3,
  },
  {
    id: 2,
    slug: 'favorites',
    name: 'Favorites',
    createdAt: '2024-01-02T00:00:00.000Z',
    updatedAt: '2024-01-02T00:00:00.000Z',
    videoCount: 5,
  },
]

const mockAddVideo = vi.fn()
const mockRemoveVideo = vi.fn()
const mockUsePlaylistsContainingVideo = vi.fn()

vi.mock('@/api/playlists', () => ({
  usePlaylists: () => ({
    data: mockPlaylists,
    isLoading: false,
    isError: false,
  }),
  useAddVideoToPlaylist: () => ({
    mutate: mockAddVideo,
    isPending: false,
  }),
  useRemoveVideoFromPlaylist: () => ({
    mutate: mockRemoveVideo,
    isPending: false,
  }),
  usePlaylistsContainingVideo: (videoId: number) => mockUsePlaylistsContainingVideo(videoId),
  useCreatePlaylist: () => ({
    mutate: vi.fn(),
    isPending: false,
    error: null,
  }),
}))

function renderWithProviders(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)
}

describe('PlaylistSelectorDialog', () => {
  beforeEach(() => {
    mockUsePlaylistsContainingVideo.mockReturnValue({ data: [], isSuccess: true })
    mockAddVideo.mockReset()
    mockRemoveVideo.mockReset()
    mockPush.mockReset()
  })

  it('renders the dialog title and playlists', () => {
    renderWithProviders(
      <PlaylistSelectorDialog videoId={10} videoTitle="Test Video" onClose={vi.fn()} />,
    )

    expect(screen.getByText('playlistSelectorDialog.title')).toBeInTheDocument()
    expect(screen.getByText('Watch Later')).toBeInTheDocument()
    expect(screen.getByText('Favorites')).toBeInTheDocument()
  })

  it('calls addVideo when clicking an unchecked playlist', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <PlaylistSelectorDialog videoId={10} videoTitle="Test Video" onClose={vi.fn()} />,
    )

    const watchLaterItem = screen.getByText('Watch Later').closest('button')!
    await user.click(watchLaterItem)

    expect(mockAddVideo).toHaveBeenCalledWith(
      { playlistSlug: 'watch-later', videoId: 10 },
      expect.any(Object),
    )
  })

  it('calls removeVideo when clicking a playlist the video is already in', async () => {
    mockUsePlaylistsContainingVideo.mockReturnValue({ data: ['watch-later'], isSuccess: true })
    const user = userEvent.setup()
    renderWithProviders(
      <PlaylistSelectorDialog videoId={10} videoTitle="Test Video" onClose={vi.fn()} />,
    )

    const watchLaterItem = screen.getByText('Watch Later').closest('button')!
    await user.click(watchLaterItem)

    expect(mockRemoveVideo).toHaveBeenCalledWith(
      { playlistSlug: 'watch-later', videoId: 10 },
      expect.any(Object),
    )
  })

  it('calls onClose when close button is clicked', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    renderWithProviders(
      <PlaylistSelectorDialog videoId={10} videoTitle="Test Video" onClose={onClose} />,
    )

    const closeButton = screen.getByText('common.close')
    await user.click(closeButton)

    expect(onClose).toHaveBeenCalledOnce()
  })

  it('calls onClose when Escape is pressed', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    renderWithProviders(
      <PlaylistSelectorDialog videoId={10} videoTitle="Test Video" onClose={onClose} />,
    )

    await user.keyboard('{Escape}')

    expect(onClose).toHaveBeenCalledOnce()
  })

  it('shows the create playlist link', () => {
    renderWithProviders(
      <PlaylistSelectorDialog videoId={10} videoTitle="Test Video" onClose={vi.fn()} />,
    )

    expect(screen.getByText('playlistSelectorDialog.createLinkText')).toBeInTheDocument()
  })

  it('filters playlists by name before selecting one', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <PlaylistSelectorDialog videoId={10} videoTitle="Test Video" onClose={vi.fn()} />,
    )

    await user.type(
      screen.getByRole('searchbox', { name: 'playlistSelectorDialog.searchAriaLabel' }),
      'fav',
    )

    expect(screen.queryByText('Watch Later')).not.toBeInTheDocument()
    expect(screen.getByText('Favorites')).toBeInTheDocument()

    await user.click(screen.getByText('Favorites').closest('button')!)

    expect(mockAddVideo).toHaveBeenCalledWith(
      { playlistSlug: 'favorites', videoId: 10 },
      expect.any(Object),
    )
  })

  it('pushes addedToPlaylist toast on successful add', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <PlaylistSelectorDialog videoId={10} videoTitle="Test Video" onClose={vi.fn()} />,
    )

    const watchLaterItem = screen.getByText('Watch Later').closest('button')!
    await user.click(watchLaterItem)

    const [, options] = mockAddVideo.mock.calls[0]
    act(() => options.onSuccess())

    expect(mockPush).toHaveBeenCalledWith('toast.addedToPlaylist', 'success', undefined, 'Test Video')
  })

  it('pushes removedFromPlaylist toast with undo action on successful remove', async () => {
    mockUsePlaylistsContainingVideo.mockReturnValue({ data: ['watch-later'], isSuccess: true })
    const user = userEvent.setup()
    renderWithProviders(
      <PlaylistSelectorDialog videoId={10} videoTitle="Test Video" onClose={vi.fn()} />,
    )

    const watchLaterItem = screen.getByText('Watch Later').closest('button')!
    await user.click(watchLaterItem)

    const [, options] = mockRemoveVideo.mock.calls[0]
    act(() => options.onSuccess())

    expect(mockPush).toHaveBeenCalledWith(
      'toast.removedFromPlaylist',
      'success',
      undefined,
      'Test Video',
      { label: 'toast.undo', onClick: expect.any(Function) },
      8000,
    )
  })

  it('pushes alreadyInPlaylist toast on add error with "already" message', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <PlaylistSelectorDialog videoId={10} videoTitle="Test Video" onClose={vi.fn()} />,
    )

    const watchLaterItem = screen.getByText('Watch Later').closest('button')!
    await user.click(watchLaterItem)

    const [, options] = mockAddVideo.mock.calls[0]
    act(() => options.onError(new ApiError('', 409, 'PLAYLIST_DUPLICATE_VIDEO')))

    expect(mockPush).toHaveBeenCalledWith('toast.alreadyInPlaylist', 'success', undefined, 'Test Video')
  })
})
