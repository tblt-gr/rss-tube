import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Video } from '@shared/schemas/video.schema'
import type { PlaylistWithVideos } from '@shared/schemas/playlist.schema'
import { Home } from '@/features/home/Home'
import { useFeedVideos } from '@/api/feed'
import { usePlaylist } from '@/api/playlists'

let mockSettings: { feedColumns?: number; hideWatchedGlobal?: boolean } | undefined
const mockPush = vi.fn()
const mockHideVideo = vi.fn()

vi.mock('@/stores/player-store', () => ({
  usePlayerStore: (
    selector: (s: {
      play: () => void
      addToQueue: () => void
      currentVideo: null
      isPlaying: boolean
      togglePlayback: () => void
    }) => unknown,
  ) =>
    selector({
      play: vi.fn(),
      addToQueue: vi.fn(),
      currentVideo: null,
      isPlaying: false,
      togglePlayback: vi.fn(),
    }),
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: typeof mockPush }) => unknown) =>
    selector({ push: mockPush }),
  HIDE_TOAST_DURATION: 8000,
}))

vi.mock('@/hooks/use-channel-navigate-with-subscribe-check', () => ({
  useChannelNavigateWithSubscribeCheck: () => ({
    navigateToChannel: vi.fn(),
    pendingChannel: null,
    clearPendingChannel: vi.fn(),
  }),
}))

vi.mock('@/api/feed', () => ({
  useFeedVideos: vi.fn(),
  useHideVideo: () => ({ mutate: mockHideVideo }),
}))

vi.mock('@/api/playlists', () => ({
  usePlaylist: vi.fn(),
  usePlaylists: () => ({ data: [] }),
  useAddVideoToPlaylist: () => ({ mutate: vi.fn() }),
  useRemoveVideoFromPlaylist: () => ({ mutate: vi.fn() }),
}))

vi.mock('@/api/settings', () => ({
  useSettings: () => ({ data: mockSettings }),
}))

const mockUseFeedVideos = vi.mocked(useFeedVideos)
const mockUsePlaylist = vi.mocked(usePlaylist)

function makeVideo(id: number, title: string, createdAt: string): Video {
  return {
    id,
    youtubeId: `video-${id}`,
    channelId: 1,
    channelName: 'Channel',
    channelYoutubeUrl: null,
    channelYoutubeId: null,
    channelAvatarUrl: null,
    title,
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
    createdAt,
    isLiked: false,
  }
}

function makePlaylist(slug: string, videos: Video[]): PlaylistWithVideos {
  return {
    id: slug === 'wl' ? 1 : 2,
    slug,
    name: slug,
    type: slug === 'wl' ? 'WATCH_LATER' : 'LIKES',
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
    videos: videos.map((video, index) => ({
      id: index + 1,
      playlistId: slug === 'wl' ? 1 : 2,
      videoId: video.id,
      position: index,
      addedAt: video.createdAt,
      video,
    })),
  }
}

describe('Home', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockHideVideo.mockReset()
    mockSettings = { feedColumns: 1 }
    mockUseFeedVideos.mockReturnValue({
      data: {
        videos: [
          makeVideo(1, 'Latest first', '2024-01-03T00:00:00.000Z'),
          makeVideo(2, 'Latest second', '2024-01-02T00:00:00.000Z'),
        ],
        total: 2,
        page: 1,
        limit: 10,
        totalPages: 1,
      },
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useFeedVideos>)
    mockUsePlaylist.mockImplementation((slug) => {
      if (slug === 'wl') {
        return {
          data: makePlaylist('wl', [
            makeVideo(3, 'Watch later old', '2024-01-01T00:00:00.000Z'),
            makeVideo(4, 'Watch later new', '2024-01-05T00:00:00.000Z'),
          ]),
          isLoading: false,
          error: null,
        } as unknown as ReturnType<typeof usePlaylist>
      }
      return {
        data: makePlaylist('like', [
          makeVideo(5, 'Liked old', '2024-01-01T00:00:00.000Z'),
          makeVideo(6, 'Liked new', '2024-01-06T00:00:00.000Z'),
        ]),
        isLoading: false,
        error: null,
      } as unknown as ReturnType<typeof usePlaylist>
    })
  })

  it('renders three recent video sections with see all links', () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Home />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'home.latestVideos' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'home.watchLater' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'home.likes' })).toBeInTheDocument()
    const seeAllLinks = screen.getAllByRole('link', { name: 'home.seeAll' })
    expect(seeAllLinks[0]).toHaveAttribute('href', '/subscriptions')
    expect(seeAllLinks[1]).toHaveAttribute('href', '/playlists/wl')
    expect(seeAllLinks[2]).toHaveAttribute('href', '/playlists/like')
  })

  it('requests latest feed videos with the same default filters as feed and orders playlist videos by added date', () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Home />
      </MemoryRouter>,
    )

    expect(mockUseFeedVideos).toHaveBeenCalledWith({ page: 1, limit: 10 })
    expect(mockUsePlaylist).toHaveBeenCalledWith('wl', { limit: 10, sort: 'dateAddedNewest' })
    expect(mockUsePlaylist).toHaveBeenCalledWith('like', { limit: 10, sort: 'dateAddedNewest' })
    const watchLaterSection = screen.getByRole('region', { name: 'home.watchLater' })
    const watchLaterTitles = within(watchLaterSection).getAllByText(/Watch later/)
    expect(watchLaterTitles[0]).toHaveTextContent('Watch later new')
  })

  it('requests latest feed videos without watched videos when the global setting is enabled', () => {
    mockSettings = { feedColumns: 1, hideWatchedGlobal: true }

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Home />
      </MemoryRouter>,
    )

    expect(mockUseFeedVideos).toHaveBeenCalledWith({ page: 1, limit: 10, hideWatched: true })
  })

  it('moves carousel forward and disables navigation at the start', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Home />
      </MemoryRouter>,
    )

    const latestSection = screen.getByRole('region', { name: 'home.latestVideos' })
    expect(within(latestSection).getByRole('button', { name: 'home.previous' })).toBeDisabled()
    await user.click(within(latestSection).getByRole('button', { name: 'home.next' }))
    expect(within(latestSection).getByRole('button', { name: 'home.previous' })).not.toBeDisabled()
  })

  it('does not advance carousel into empty space when multiple cards are visible', async () => {
    const clientWidthSpy = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get')
    clientWidthSpy.mockReturnValue(1000)
    mockSettings = { feedColumns: 4 }
    mockUseFeedVideos.mockReturnValue({
      data: {
        videos: [
          makeVideo(1, 'Latest 1', '2024-01-05T00:00:00.000Z'),
          makeVideo(2, 'Latest 2', '2024-01-04T00:00:00.000Z'),
          makeVideo(3, 'Latest 3', '2024-01-03T00:00:00.000Z'),
          makeVideo(4, 'Latest 4', '2024-01-02T00:00:00.000Z'),
          makeVideo(5, 'Latest 5', '2024-01-01T00:00:00.000Z'),
        ],
        total: 5,
        page: 1,
        limit: 10,
        totalPages: 1,
      },
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useFeedVideos>)
    const user = userEvent.setup()

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Home />
      </MemoryRouter>,
    )

    const latestSection = screen.getByRole('region', { name: 'home.latestVideos' })
    const nextButton = within(latestSection).getByRole('button', { name: 'home.next' })
    await user.click(nextButton)
    expect(nextButton).not.toBeDisabled()
    await user.click(nextButton)

    expect(nextButton).toBeDisabled()
    clientWidthSpy.mockRestore()
  })

  it('shows action buttons on video card when hovered', async () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Home />
      </MemoryRouter>,
    )

    const latestSection = screen.getByRole('region', { name: 'home.latestVideos' })
    const videoCard = within(latestSection).getAllByRole('button', { name: 'Latest first' })[0]
    expect(videoCard).toBeInTheDocument()

    expect(
      within(latestSection).getAllByRole('button', { name: 'videoCard.hideTitle' })[0],
    ).toBeInTheDocument()
    expect(
      within(latestSection).getAllByRole('button', { name: 'videoCard.watchLaterTitle' })[0],
    ).toBeInTheDocument()
    expect(
      within(latestSection).getAllByRole('button', { name: 'videoCard.addToQueueTitle' })[0],
    ).toBeInTheDocument()
    expect(
      within(latestSection).getAllByRole('button', { name: 'videoCard.moreOptions' })[0],
    ).toBeInTheDocument()
  })

  it('does not show hide button in watch later and liked sections', () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Home />
      </MemoryRouter>,
    )

    const watchLaterSection = screen.getByRole('region', { name: 'home.watchLater' })
    const likesSection = screen.getByRole('region', { name: 'home.likes' })

    expect(
      within(watchLaterSection).queryAllByRole('button', { name: 'videoCard.hideTitle' }),
    ).toHaveLength(0)
    expect(
      within(likesSection).queryAllByRole('button', { name: 'videoCard.hideTitle' }),
    ).toHaveLength(0)
  })

  it('hides empty sections', () => {
    mockUsePlaylist.mockImplementation(
      (slug) =>
        ({
          data: makePlaylist(slug as string, []),
          isLoading: false,
          error: null,
        }) as unknown as ReturnType<typeof usePlaylist>,
    )

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Home />
      </MemoryRouter>,
    )

    expect(screen.queryByRole('region', { name: 'home.watchLater' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'home.likes' })).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'home.latestVideos' })).toBeInTheDocument()
  })

  it('shows empty state when all sections are empty', () => {
    mockUseFeedVideos.mockReturnValue({
      data: { videos: [], total: 0, page: 1, limit: 10, totalPages: 0 },
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useFeedVideos>)
    mockUsePlaylist.mockImplementation(
      (slug) =>
        ({
          data: makePlaylist(slug as string, []),
          isLoading: false,
          error: null,
        }) as unknown as ReturnType<typeof usePlaylist>,
    )

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Home />
      </MemoryRouter>,
    )

    expect(screen.queryByRole('region', { name: 'home.latestVideos' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'home.watchLater' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'home.likes' })).not.toBeInTheDocument()
    expect(screen.getByText('emptyState.title')).toBeInTheDocument()
  })

  it('does not show empty state when some sections have videos', () => {
    mockUsePlaylist.mockImplementation(
      (slug) =>
        ({
          data: makePlaylist(slug as string, []),
          isLoading: false,
          error: null,
        }) as unknown as ReturnType<typeof usePlaylist>,
    )

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Home />
      </MemoryRouter>,
    )

    expect(screen.queryByText('emptyState.title')).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'home.latestVideos' })).toBeInTheDocument()
  })

  it('does not show empty state when a query errors', () => {
    mockUseFeedVideos.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('network error'),
    } as unknown as ReturnType<typeof useFeedVideos>)

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Home />
      </MemoryRouter>,
    )

    expect(screen.queryByText('emptyState.title')).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'home.latestVideos' })).toBeInTheDocument()
  })

  it('keeps showing carousel skeletons when queries error', () => {
    mockUseFeedVideos.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('network error'),
    } as unknown as ReturnType<typeof useFeedVideos>)
    mockUsePlaylist.mockImplementation(
      () =>
        ({
          data: undefined,
          isLoading: false,
          isError: true,
          error: new Error('network error'),
        }) as unknown as ReturnType<typeof usePlaylist>,
    )

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Home />
      </MemoryRouter>,
    )

    for (const label of ['home.latestVideos', 'home.watchLater', 'home.likes']) {
      const section = screen.getByRole('region', { name: label })
      expect(within(section).getAllByTestId('carousel-skeleton-card')).toHaveLength(1)
    }
  })

  it('hides video from context menu only in latest videos section', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Home />
      </MemoryRouter>,
    )

    const watchLaterSection = screen.getByRole('region', { name: 'home.watchLater' })
    const watchLaterMoreButton = within(watchLaterSection).getAllByRole('button', {
      name: 'videoCard.moreOptions',
    })[0]
    await user.click(watchLaterMoreButton)
    expect(screen.queryByText('feed.contextMenu.hideVideo')).not.toBeInTheDocument()

    await user.keyboard('{Escape}')

    const latestSection = screen.getByRole('region', { name: 'home.latestVideos' })
    const latestMoreButton = within(latestSection).getAllByRole('button', {
      name: 'videoCard.moreOptions',
    })[0]
    await user.click(latestMoreButton)
    expect(screen.getByText('feed.contextMenu.hideVideo')).toBeInTheDocument()
  })

  it('offers undo when hiding a latest video from the context menu', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Home />
      </MemoryRouter>,
    )

    const latestSection = screen.getByRole('region', { name: 'home.latestVideos' })
    const latestMoreButton = within(latestSection).getAllByRole('button', {
      name: 'videoCard.moreOptions',
    })[0]
    await user.click(latestMoreButton)
    await user.click(screen.getByRole('menuitem', { name: 'feed.contextMenu.hideVideo' }))

    expect(mockHideVideo).toHaveBeenCalledWith(
      { id: 1, isHidden: true },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )

    const hideOptions = mockHideVideo.mock.calls[0][1]
    hideOptions.onSuccess()

    expect(mockPush).toHaveBeenCalledWith(
      'toast.videoHidden',
      'success',
      undefined,
      expect.any(String),
      expect.objectContaining({
        label: 'toast.undo',
        onClick: expect.any(Function),
      }),
      expect.any(Number),
    )

    const undoAction = mockPush.mock.calls[0][4].onClick
    undoAction()

    expect(mockHideVideo).toHaveBeenCalledWith({ id: 1, isHidden: false })
  })
})
