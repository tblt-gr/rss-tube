import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { SuggestionsPanel } from '@/features/player/suggestions/SuggestionsPanel'
import type { Video } from '@shared/schemas/video.schema'
import { useVideoSuggestions } from '@/api/videos'

vi.mock('@/api/videos', () => ({
  useVideoSuggestions: vi.fn(),
}))

vi.mock('@/hooks/use-channel-navigate-with-subscribe-check', () => ({
  useChannelNavigateWithSubscribeCheck: () => ({
    navigateToChannel: vi.fn(),
    pendingChannel: null,
    clearPendingChannel: vi.fn(),
  }),
}))

const mockUseVideoSuggestions = vi.mocked(useVideoSuggestions)

const makeVideo = (id: number): Video => ({
  id,
  youtubeId: `yt${id}`,
  channelId: 1,
  channelName: `Channel ${id}`,
  channelYoutubeUrl: null,
  channelYoutubeId: null,
  channelAvatarUrl: null,
  title: `Video ${id}`,
  description: null,
  thumbnailUrl: `https://example.com/thumb${id}.jpg`,
  publishedAt: new Date().toISOString(),
  duration: null,
  isHidden: false,
  isShort: false,
  isLive: false,
  savedPosition: null,
  viewCount: null,
  watchedAt: null,
  createdAt: new Date().toISOString(),
  isLiked: false,
})

const v1 = makeVideo(1)
const v2 = makeVideo(2)

function renderPanel(props?: {
  videoId?: number
  onPlayVideo?: (v: Video) => void
  onAddToQueue?: (v: Video) => void
  onWatchLater?: (v: Video) => void
  onSaveToPlaylist?: (v: Video) => void
}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <QueryClientProvider client={queryClient}>
        <SuggestionsPanel
          videoId={props?.videoId ?? 1}
          onPlayVideo={props?.onPlayVideo ?? vi.fn()}
          onAddToQueue={props?.onAddToQueue ?? vi.fn()}
          onWatchLater={props?.onWatchLater ?? vi.fn()}
          onSaveToPlaylist={props?.onSaveToPlaylist ?? vi.fn()}
        />
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('SuggestionsPanel', () => {
  beforeEach(() => {
    mockUseVideoSuggestions.mockReset()
  })

  it('renders skeleton when loading', () => {
    mockUseVideoSuggestions.mockReturnValue({
      data: undefined,
      isLoading: true,
    } as unknown as ReturnType<typeof useVideoSuggestions>)

    const { container } = renderPanel()
    expect(container).not.toBeEmptyDOMElement()
  })

  it('returns null when no suggestions', () => {
    mockUseVideoSuggestions.mockReturnValue({
      data: { videos: [], channel: null, categories: [] },
      isLoading: false,
    } as unknown as ReturnType<typeof useVideoSuggestions>)

    const { container } = renderPanel()
    expect(container).toBeEmptyDOMElement()
  })

  it('renders suggestions when data is available', () => {
    mockUseVideoSuggestions.mockReturnValue({
      data: { videos: [v1, v2], channel: null, categories: [] },
      isLoading: false,
    } as unknown as ReturnType<typeof useVideoSuggestions>)

    renderPanel()
    expect(screen.getByText('Video 1')).toBeInTheDocument()
    expect(screen.getByText('Video 2')).toBeInTheDocument()
  })

  it('renders thumbnails with correct src', () => {
    mockUseVideoSuggestions.mockReturnValue({
      data: { videos: [v1], channel: null, categories: [] },
      isLoading: false,
    } as unknown as ReturnType<typeof useVideoSuggestions>)

    renderPanel()
    const img = document.querySelector('img[src="https://example.com/thumb1.jpg"]')
    expect(img).toBeInTheDocument()
    expect(img).toHaveAttribute('alt', '')
  })

  it('calls onPlayVideo when clicking a suggestion title', async () => {
    const user = userEvent.setup()
    const mockPlay = vi.fn()

    mockUseVideoSuggestions.mockReturnValue({
      data: { videos: [v1], channel: null, categories: [] },
      isLoading: false,
    } as unknown as ReturnType<typeof useVideoSuggestions>)

    renderPanel({ onPlayVideo: mockPlay })
    await user.click(screen.getByRole('button', { name: /player\.playQueueVideo/ }))
    expect(mockPlay).toHaveBeenCalledWith(v1)
  })

  it('renders a three-dot menu button for each suggestion', () => {
    mockUseVideoSuggestions.mockReturnValue({
      data: { videos: [v1, v2], channel: null, categories: [] },
      isLoading: false,
    } as unknown as ReturnType<typeof useVideoSuggestions>)

    renderPanel()
    const menuButtons = screen.getAllByRole('button', { name: /player\.queueItemOptions/ })
    expect(menuButtons).toHaveLength(2)
  })

  it('renders correct context menu items: add to queue, watch later, save to playlist', async () => {
    const user = userEvent.setup()

    mockUseVideoSuggestions.mockReturnValue({
      data: { videos: [v1], channel: null, categories: [] },
      isLoading: false,
    } as unknown as ReturnType<typeof useVideoSuggestions>)

    renderPanel()
    const menuButton = screen.getByRole('button', { name: /player\.queueItemOptions/ })
    await user.click(menuButton)

    expect(screen.getByText('feed.contextMenu.addToQueue')).toBeInTheDocument()
    expect(screen.getByText('feed.contextMenu.watchLater')).toBeInTheDocument()
    expect(screen.getByText('feed.contextMenu.saveToPlaylist')).toBeInTheDocument()
  })

  it('shows view count and publication date on the line after the channel', () => {
    mockUseVideoSuggestions.mockReturnValue({
      data: {
        videos: [
          {
            ...v1,
            viewCount: 1500,
            publishedAt: '2024-01-01T00:00:00.000Z',
          },
        ],
        channel: null,
        categories: [],
      },
      isLoading: false,
    } as unknown as ReturnType<typeof useVideoSuggestions>)

    renderPanel()

    const meta = screen.getByText(/videoCard\.viewCountK • relativeDate\./)

    expect(meta.previousElementSibling).toHaveTextContent('Channel 1')
    expect(meta.textContent?.trimStart().startsWith('•')).toBe(false)
  })

  it('calls onPlayVideo when clicking the metadata line', async () => {
    const user = userEvent.setup()
    const mockPlay = vi.fn()

    mockUseVideoSuggestions.mockReturnValue({
      data: {
        videos: [
          {
            ...v1,
            viewCount: 1500,
            publishedAt: '2024-01-01T00:00:00.000Z',
          },
        ],
        channel: null,
        categories: [],
      },
      isLoading: false,
    } as unknown as ReturnType<typeof useVideoSuggestions>)

    renderPanel({ onPlayVideo: mockPlay })
    await user.click(screen.getByText(/videoCard\.viewCountK • relativeDate\./))

    expect(mockPlay).toHaveBeenCalledWith(expect.objectContaining({ id: v1.id }))
  })

  it('does not call onPlayVideo when clicking the channel', async () => {
    const user = userEvent.setup()
    const mockPlay = vi.fn()

    mockUseVideoSuggestions.mockReturnValue({
      data: { videos: [v1], channel: null, categories: [] },
      isLoading: false,
    } as unknown as ReturnType<typeof useVideoSuggestions>)

    renderPanel({ onPlayVideo: mockPlay })
    await user.click(screen.getByText('Channel 1'))

    expect(mockPlay).not.toHaveBeenCalled()
  })

  it('does not render hide video in context menu', async () => {
    const user = userEvent.setup()

    mockUseVideoSuggestions.mockReturnValue({
      data: { videos: [v1], channel: null, categories: [] },
      isLoading: false,
    } as unknown as ReturnType<typeof useVideoSuggestions>)

    renderPanel()
    const menuButton = screen.getByRole('button', { name: /player\.queueItemOptions/ })
    await user.click(menuButton)

    expect(screen.queryByText('feed.contextMenu.hideVideo')).not.toBeInTheDocument()
  })

  it('calls onAddToQueue when selecting add to queue from context menu', async () => {
    const user = userEvent.setup()
    const mockAddToQueue = vi.fn()

    mockUseVideoSuggestions.mockReturnValue({
      data: { videos: [v1], channel: null, categories: [] },
      isLoading: false,
    } as unknown as ReturnType<typeof useVideoSuggestions>)

    renderPanel({ onAddToQueue: mockAddToQueue })
    await user.click(screen.getByRole('button', { name: /player\.queueItemOptions/ }))
    await user.click(screen.getByText('feed.contextMenu.addToQueue'))
    expect(mockAddToQueue).toHaveBeenCalledWith(v1)
  })

  it('calls onWatchLater when selecting watch later from context menu', async () => {
    const user = userEvent.setup()
    const mockWatchLater = vi.fn()

    mockUseVideoSuggestions.mockReturnValue({
      data: { videos: [v1], channel: null, categories: [] },
      isLoading: false,
    } as unknown as ReturnType<typeof useVideoSuggestions>)

    renderPanel({ onWatchLater: mockWatchLater })
    await user.click(screen.getByRole('button', { name: /player\.queueItemOptions/ }))
    await user.click(screen.getByText('feed.contextMenu.watchLater'))
    expect(mockWatchLater).toHaveBeenCalledWith(v1)
  })

  it('calls onSaveToPlaylist when selecting save to playlist from context menu', async () => {
    const user = userEvent.setup()
    const mockSaveToPlaylist = vi.fn()

    mockUseVideoSuggestions.mockReturnValue({
      data: { videos: [v1], channel: null, categories: [] },
      isLoading: false,
    } as unknown as ReturnType<typeof useVideoSuggestions>)

    renderPanel({ onSaveToPlaylist: mockSaveToPlaylist })
    await user.click(screen.getByRole('button', { name: /player\.queueItemOptions/ }))
    await user.click(screen.getByText('feed.contextMenu.saveToPlaylist'))
    expect(mockSaveToPlaylist).toHaveBeenCalledWith(v1)
  })

  it('does not render source chips when there is no channel or category', () => {
    mockUseVideoSuggestions.mockReturnValue({
      data: { videos: [v1], channel: null, categories: [] },
      isLoading: false,
    } as unknown as ReturnType<typeof useVideoSuggestions>)

    renderPanel()
    expect(screen.queryByText('player.suggestionsSourceAll')).not.toBeInTheDocument()
  })

  it('renders All, channel and category chips when available', () => {
    mockUseVideoSuggestions.mockReturnValue({
      data: {
        videos: [v1],
        channel: { id: 7, name: 'My Channel' },
        categories: [
          { id: 5, name: 'Tech' },
          { id: 6, name: 'Music' },
        ],
      },
      isLoading: false,
    } as unknown as ReturnType<typeof useVideoSuggestions>)

    renderPanel()
    expect(screen.getByText('player.suggestionsSourceAll')).toBeInTheDocument()
    expect(screen.getByText('My Channel')).toBeInTheDocument()
    expect(screen.getByText('Tech')).toBeInTheDocument()
    expect(screen.getByText('Music')).toBeInTheDocument()
  })

  it('shows an empty message when a filter returns no videos but chips exist', () => {
    mockUseVideoSuggestions.mockReturnValue({
      data: { videos: [], channel: { id: 7, name: 'My Channel' }, categories: [] },
      isLoading: false,
    } as unknown as ReturnType<typeof useVideoSuggestions>)

    renderPanel()
    expect(screen.getByText('My Channel')).toBeInTheDocument()
    expect(screen.getByText('player.suggestionsSourceEmpty')).toBeInTheDocument()
  })

  it('marks the All chip as active by default', () => {
    mockUseVideoSuggestions.mockReturnValue({
      data: { videos: [v1], channel: { id: 7, name: 'My Channel' }, categories: [] },
      isLoading: false,
    } as unknown as ReturnType<typeof useVideoSuggestions>)

    renderPanel()
    expect(screen.getByRole('button', { name: 'player.suggestionsSourceAll' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('refetches with the channel source when clicking the channel chip', async () => {
    const user = userEvent.setup()
    mockUseVideoSuggestions.mockReturnValue({
      data: { videos: [v1], channel: { id: 7, name: 'My Channel' }, categories: [] },
      isLoading: false,
    } as unknown as ReturnType<typeof useVideoSuggestions>)

    renderPanel()
    await user.click(screen.getByRole('button', { name: 'My Channel' }))

    expect(mockUseVideoSuggestions).toHaveBeenLastCalledWith(1, { source: 'channel' })
  })

  it('refetches with the category source when clicking a category chip', async () => {
    const user = userEvent.setup()
    mockUseVideoSuggestions.mockReturnValue({
      data: {
        videos: [v1],
        channel: { id: 7, name: 'My Channel' },
        categories: [{ id: 5, name: 'Tech' }],
      },
      isLoading: false,
    } as unknown as ReturnType<typeof useVideoSuggestions>)

    renderPanel()
    await user.click(screen.getByRole('button', { name: 'Tech' }))

    expect(mockUseVideoSuggestions).toHaveBeenLastCalledWith(1, {
      source: 'category',
      categoryId: 5,
    })
  })

  it('refetches with the resume source when clicking the resume chip', async () => {
    const user = userEvent.setup()
    mockUseVideoSuggestions.mockReturnValue({
      data: {
        videos: [v1],
        channel: { id: 7, name: 'My Channel' },
        categories: [],
        hasResume: true,
      },
      isLoading: false,
    } as unknown as ReturnType<typeof useVideoSuggestions>)

    renderPanel()
    await user.click(screen.getByRole('button', { name: 'player.suggestionsSourceResume' }))

    expect(mockUseVideoSuggestions).toHaveBeenLastCalledWith(1, { source: 'resume' })
  })

  it('renders the resume chip last, after the category chips', () => {
    mockUseVideoSuggestions.mockReturnValue({
      data: {
        videos: [v1],
        channel: { id: 7, name: 'My Channel' },
        categories: [{ id: 5, name: 'Tech' }],
        hasResume: true,
      },
      isLoading: false,
    } as unknown as ReturnType<typeof useVideoSuggestions>)

    renderPanel()

    const category = screen.getByRole('button', { name: 'Tech' })
    const resume = screen.getByRole('button', { name: 'player.suggestionsSourceResume' })
    expect(category.compareDocumentPosition(resume) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('does not render the resume chip when no resume videos exist', () => {
    mockUseVideoSuggestions.mockReturnValue({
      data: {
        videos: [v1],
        channel: { id: 7, name: 'My Channel' },
        categories: [],
        hasResume: false,
      },
      isLoading: false,
    } as unknown as ReturnType<typeof useVideoSuggestions>)

    renderPanel()
    expect(
      screen.queryByRole('button', { name: 'player.suggestionsSourceResume' }),
    ).not.toBeInTheDocument()
  })
})
