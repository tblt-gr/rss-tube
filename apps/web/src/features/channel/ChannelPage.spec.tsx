import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Channel } from '@shared/schemas/channel.schema'
import type { Video } from '@shared/schemas/video.schema'
import { ChannelPage } from '@/features/channel/ChannelPage'
import { useChannelByYoutubeId, useRefreshChannelMetadata } from '@/api/channels'
import { useFeedVideos, useInfiniteFeedVideos } from '@/api/feed'

const mockPush = vi.fn()
const mockRefreshMetadata = vi.fn()
const mockDeleteChannel = vi.fn()
let mockSettings: { feedColumns?: number } | undefined

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: { count?: number }) =>
      opts?.count === undefined ? key : `${key} ${opts.count}`,
  }),
  initReactI18next: { type: '3rdParty', init: vi.fn() },
}))

vi.mock('@/stores/player-store', () => ({
  usePlayerStore: (selector: (s: { queueNext: () => void; addToQueue: () => void }) => unknown) =>
    selector({ queueNext: vi.fn(), addToQueue: vi.fn() }),
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: typeof mockPush }) => unknown) =>
    selector({ push: mockPush }),
}))

vi.mock('@/api/channels', () => ({
  useChannelByYoutubeId: vi.fn(),
  useRefreshChannelMetadata: vi.fn(),
  useUpdateChannel: () => ({ mutate: vi.fn() }),
  useDeleteChannel: () => ({ mutate: mockDeleteChannel, isPending: false }),
}))

vi.mock('@/api/feed', () => ({
  useFeedVideos: vi.fn(),
  useInfiniteFeedVideos: vi.fn(),
}))

vi.mock('@/api/playlists', () => ({
  usePlaylists: () => ({ data: [] }),
  useAddVideoToPlaylist: () => ({ mutate: vi.fn() }),
  useRemoveVideoFromPlaylist: () => ({ mutate: vi.fn() }),
}))

vi.mock('@/api/settings', () => ({
  useSettings: () => ({ data: mockSettings }),
}))

vi.mock('@/features/feed/feed-grid/FeedGrid', () => ({
  FeedGrid: ({
    videos,
    columnCount,
    onHide,
    onContextMenu,
    showChannelName,
  }: {
    videos: Video[]
    columnCount?: number
    onHide?: unknown
    onContextMenu?: (video: Video, anchor: HTMLElement) => void
    showChannelName?: boolean
  }) => (
    <div
      data-testid="channel-feed-grid"
      data-column-count={columnCount ?? ''}
      data-has-hide-action={onHide ? 'true' : 'false'}
      data-show-channel-name={String(showChannelName)}
    >
      {videos[0] && onContextMenu && (
        <button type="button" onClick={(e) => onContextMenu(videos[0], e.currentTarget)}>
          open video menu
        </button>
      )}
    </div>
  ),
}))

const mockUseChannelByYoutubeId = vi.mocked(useChannelByYoutubeId)
const mockUseRefreshChannelMetadata = vi.mocked(useRefreshChannelMetadata)
const mockUseInfiniteFeedVideos = vi.mocked(useInfiniteFeedVideos)
const mockUseFeedVideos = vi.mocked(useFeedVideos)

function makeChannel(overrides: Partial<Channel> = {}): Channel {
  return {
    id: 42,
    name: 'Old Channel',
    avatarUrl: 'https://old.example/avatar.jpg',
    bannerUrl: null,
    categoryIds: [],
    muted: false,
    filterShorts: false,
    filterLive: false,
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
    youtubeChannelId: 'UCfresh',
    ...overrides,
  }
}

function renderChannelPage() {
  return render(
    <MemoryRouter initialEntries={['/channels/UCfresh']}>
      <Routes>
        <Route path="/channels/:id" element={<ChannelPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

function mockFeed(total: number, isPlaceholderData = false) {
  mockUseInfiniteFeedVideos.mockReturnValue({
    data: { videos: [], page: 1, totalPages: 1, total, limit: 30 },
    isLoading: false,
    isPlaceholderData,
    error: null,
  } as unknown as ReturnType<typeof useInfiniteFeedVideos>)
}

function lastFeedParams() {
  return mockUseInfiniteFeedVideos.mock.lastCall?.[0]
}

function hideWatchedToggle() {
  return screen.getByRole('button', { name: 'channelPage.hideWatched' })
}

function ChannelSwitcher() {
  const navigate = useNavigate()
  return (
    <>
      <button type="button" onClick={() => navigate('/channels/UCother')}>
        go to other
      </button>
      <button type="button" onClick={() => navigate('/channels/UCfresh')}>
        go to fresh
      </button>
    </>
  )
}

describe('ChannelPage', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockRefreshMetadata.mockReset()
    mockDeleteChannel.mockReset()
    mockSettings = undefined
    mockUseChannelByYoutubeId.mockReturnValue({
      data: makeChannel(),
    } as unknown as ReturnType<typeof useChannelByYoutubeId>)
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: { videos: [], page: 1, totalPages: 1, total: 0, limit: 30 },
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)
    mockUseRefreshChannelMetadata.mockReturnValue({
      mutate: mockRefreshMetadata,
      isPending: false,
    } as unknown as ReturnType<typeof useRefreshChannelMetadata>)
    mockUseFeedVideos.mockReset()
    mockUseFeedVideos.mockReturnValue({
      data: { videos: [], page: 1, totalPages: 0, total: 0, limit: 1 },
    } as unknown as ReturnType<typeof useFeedVideos>)
  })

  describe('hide watched toggle', () => {
    it('is off by default and keeps watched videos in the list', () => {
      renderChannelPage()

      expect(hideWatchedToggle()).toHaveAttribute('aria-pressed', 'false')
      expect(lastFeedParams()).not.toHaveProperty('hideWatched', true)
      expect(lastFeedParams()).not.toHaveProperty('excludeWatched', true)
    })

    it('requests unwatched videos when on and everything again when off', async () => {
      const user = userEvent.setup()
      renderChannelPage()

      await user.click(hideWatchedToggle())

      expect(hideWatchedToggle()).toHaveAttribute('aria-pressed', 'true')
      expect(lastFeedParams()).toMatchObject({
        channelId: 42,
        includeHidden: true,
        includeMuted: true,
        hideWatched: true,
        excludeWatched: true,
      })

      await user.click(hideWatchedToggle())

      expect(hideWatchedToggle()).toHaveAttribute('aria-pressed', 'false')
      expect(lastFeedParams()?.hideWatched).toBeUndefined()
      expect(lastFeedParams()?.excludeWatched).toBeUndefined()
    })

    it('is operable from the keyboard and survives a sort change', async () => {
      const user = userEvent.setup()
      renderChannelPage()

      hideWatchedToggle().focus()
      await user.keyboard('{Enter}')
      await user.click(screen.getByRole('button', { name: 'channelPage.sortOldest' }))

      expect(lastFeedParams()).toMatchObject({ hideWatched: true, order: 'asc' })
    })

    it('resets when the page is reopened', async () => {
      const user = userEvent.setup()
      const { unmount } = renderChannelPage()
      await user.click(hideWatchedToggle())

      unmount()
      renderChannelPage()

      expect(hideWatchedToggle()).toHaveAttribute('aria-pressed', 'false')
    })

    it('resets when navigating to another channel and back', async () => {
      const user = userEvent.setup()
      render(
        <MemoryRouter initialEntries={['/channels/UCfresh']}>
          <ChannelSwitcher />
          <Routes>
            <Route path="/channels/:id" element={<ChannelPage />} />
          </Routes>
        </MemoryRouter>,
      )
      await user.click(hideWatchedToggle())

      await user.click(screen.getByRole('button', { name: 'go to other' }))
      expect(hideWatchedToggle()).toHaveAttribute('aria-pressed', 'false')

      await user.click(screen.getByRole('button', { name: 'go to fresh' }))
      expect(hideWatchedToggle()).toHaveAttribute('aria-pressed', 'false')
    })

    it('shows a dedicated empty state when every video has been watched', async () => {
      const user = userEvent.setup()
      mockFeed(0)
      mockUseFeedVideos.mockReturnValue({
        data: { videos: [], page: 1, totalPages: 12, total: 12, limit: 1 },
      } as unknown as ReturnType<typeof useFeedVideos>)
      renderChannelPage()

      await user.click(hideWatchedToggle())

      expect(screen.getByText('channelPage.allWatchedState')).toBeInTheDocument()
      expect(screen.queryByText('channelPage.emptyState')).not.toBeInTheDocument()
    })

    it('keeps the generic empty state when the channel has no video to hide', async () => {
      const user = userEvent.setup()
      renderChannelPage()

      await user.click(hideWatchedToggle())

      expect(screen.getByText('channelPage.emptyState')).toBeInTheDocument()
      expect(screen.queryByText('channelPage.allWatchedState')).not.toBeInTheDocument()
    })

    it('shows no empty state while the previous list is still displayed', () => {
      mockFeed(0, true)
      renderChannelPage()

      expect(screen.queryByText('channelPage.emptyState')).not.toBeInTheDocument()
      expect(screen.queryByText('channelPage.allWatchedState')).not.toBeInTheDocument()
    })

    it('keeps the channel total in the header', async () => {
      const user = userEvent.setup()
      mockFeed(3)
      mockUseFeedVideos.mockReturnValue({
        data: { videos: [], page: 1, totalPages: 12, total: 12, limit: 1 },
      } as unknown as ReturnType<typeof useFeedVideos>)
      renderChannelPage()

      await user.click(hideWatchedToggle())

      expect(screen.getByText('channelPage.videoCount 12')).toBeInTheDocument()
    })
  })

  it('toggles the channel actions menu on successive trigger clicks', async () => {
    const user = userEvent.setup()
    renderChannelPage()

    const trigger = screen.getByRole('button', { name: 'channelPage.actions' })

    await user.click(trigger)
    expect(screen.queryByRole('menu'), 'click 1').not.toBeNull()

    await user.click(trigger)
    expect(screen.queryByRole('menu'), 'click 2').toBeNull()

    await user.click(trigger)
    expect(screen.queryByRole('menu'), 'click 3').not.toBeNull()

    await user.click(trigger)
    expect(screen.queryByRole('menu'), 'click 4').toBeNull()
  })

  it('refreshes channel metadata from the channel actions menu', async () => {
    const user = userEvent.setup()
    renderChannelPage()

    await user.click(screen.getByRole('button', { name: 'channelPage.actions' }))
    await user.click(screen.getByRole('menuitem', { name: 'channelPage.refreshMetadataButton' }))

    expect(mockRefreshMetadata).toHaveBeenCalledWith(42, {
      onSuccess: expect.any(Function),
      onError: expect.any(Function),
    })

    const options = mockRefreshMetadata.mock.calls[0][1]
    options.onSuccess(makeChannel({ name: 'Fresh Channel' }))
    expect(mockPush).toHaveBeenCalledWith('channelPage.refreshMetadataSuccess')

    options.onError(new Error('refresh failed'))
    expect(mockPush).toHaveBeenCalledWith('channelPage.refreshMetadataError', 'error')
  })

  it('renders a complete channel header skeleton while the channel is loading', () => {
    mockUseChannelByYoutubeId.mockReturnValue({
      data: undefined,
    } as unknown as ReturnType<typeof useChannelByYoutubeId>)
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)

    renderChannelPage()

    expect(screen.getByTestId('channel-header-skeleton-avatar')).toBeInTheDocument()
    expect(screen.getByTestId('channel-header-skeleton-title')).toBeInTheDocument()
    expect(screen.getByTestId('channel-header-skeleton-count')).toBeInTheDocument()
    expect(screen.getAllByTestId('channel-header-skeleton-action')).toHaveLength(2)
  })

  it('disables the refresh menu item while metadata is refreshing', async () => {
    const user = userEvent.setup()
    mockUseRefreshChannelMetadata.mockReturnValue({
      mutate: mockRefreshMetadata,
      isPending: true,
    } as unknown as ReturnType<typeof useRefreshChannelMetadata>)

    renderChannelPage()

    await user.click(screen.getByRole('button', { name: 'channelPage.actions' }))

    expect(
      screen.getByRole('menuitem', { name: 'channelPage.refreshMetadataLoading' }),
    ).toBeDisabled()
  })

  it('passes the configured column count to the channel feed grid', () => {
    mockSettings = { feedColumns: 3 }
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: {
        videos: [
          {
            id: 1,
            youtubeId: 'abc12345678',
            channelId: 42,
            channelName: 'Old Channel',
            channelYoutubeUrl: null,
            channelYoutubeId: 'UCfresh',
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
          },
        ],
        page: 1,
        totalPages: 1,
        total: 1,
        limit: 30,
      },
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)

    renderChannelPage()

    expect(screen.getByTestId('channel-feed-grid')).toHaveAttribute('data-column-count', '3')
  })

  it('hides the channel name in channel page video cards', () => {
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: {
        videos: [
          {
            id: 1,
            youtubeId: 'abc12345678',
            channelId: 42,
            channelName: 'Old Channel',
            channelYoutubeUrl: null,
            channelYoutubeId: 'UCfresh',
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
          },
        ],
        page: 1,
        totalPages: 1,
        total: 1,
        limit: 30,
      },
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)

    renderChannelPage()

    expect(screen.getByTestId('channel-feed-grid')).toHaveAttribute(
      'data-show-channel-name',
      'false',
    )
  })

  it('requests every channel video, including hidden and watched videos', () => {
    renderChannelPage()

    expect(mockUseInfiniteFeedVideos).toHaveBeenCalledWith(
      expect.objectContaining({
        channelId: 42,
        includeHidden: true,
        includeMuted: true,
      }),
      { enabled: true },
    )
  })

  it('does not expose the hide video hover action on channel videos', () => {
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: {
        videos: [
          {
            id: 1,
            youtubeId: 'abc12345678',
            channelId: 42,
            channelName: 'Old Channel',
            channelYoutubeUrl: null,
            channelYoutubeId: 'UCfresh',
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
          },
        ],
        page: 1,
        totalPages: 1,
        total: 1,
        limit: 30,
      },
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)

    renderChannelPage()

    expect(screen.getByTestId('channel-feed-grid')).toHaveAttribute('data-has-hide-action', 'false')
  })

  it('does not expose the hide video context menu action on channel videos', async () => {
    const user = userEvent.setup()
    mockUseInfiniteFeedVideos.mockReturnValue({
      data: {
        videos: [
          {
            id: 1,
            youtubeId: 'abc12345678',
            channelId: 42,
            channelName: 'Old Channel',
            channelYoutubeUrl: null,
            channelYoutubeId: 'UCfresh',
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
          },
        ],
        page: 1,
        totalPages: 1,
        total: 1,
        limit: 30,
      },
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useInfiniteFeedVideos>)

    renderChannelPage()

    await user.click(screen.getByRole('button', { name: 'open video menu' }))

    expect(
      screen.queryByRole('menuitem', { name: 'feed.contextMenu.hideVideo' }),
    ).not.toBeInTheDocument()
  })

  it('redirects to subscriptions after deleting the current channel', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/channels/UCfresh']}>
        <Routes>
          <Route path="/channels/:id" element={<ChannelPage />} />
          <Route path="/subscriptions" element={<div>subscriptions page</div>} />
        </Routes>
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: 'channelPage.actions' }))
    await user.click(screen.getByRole('menuitem', { name: 'channelPage.deleteButton' }))
    await user.click(screen.getByRole('button', { name: 'common.delete' }))

    const options = mockDeleteChannel.mock.calls[0][1]
    await act(async () => {
      options.onSuccess()
    })

    expect(screen.getByText('subscriptions page')).toBeInTheDocument()
  })
})
