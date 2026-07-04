import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { QueuePanel } from '@/features/player/queue/QueuePanel'
import { usePlayerStore } from '@/stores/player-store'
import type { Video } from '@shared/schemas/video.schema'

vi.mock('@/hooks/use-channel-navigate-with-subscribe-check', () => ({
  useChannelNavigateWithSubscribeCheck: () => ({
    navigateToChannel: vi.fn(),
    pendingChannel: null,
    clearPendingChannel: vi.fn(),
  }),
}))

const mockNavigate = vi.fn()

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom')
  return { ...actual, useNavigate: () => mockNavigate }
})

const mockPush = vi.fn()

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: typeof mockPush }) => unknown) =>
    selector({ push: mockPush }),
  HIDE_TOAST_DURATION: 8000,
}))

const mockUseDominantColor = vi.fn()

vi.mock('@/hooks/use-dominant-color', () => ({
  useDominantColor: (imageUrl?: string) => mockUseDominantColor(imageUrl),
}))

const mockRemoveVideoFromPlaylist = vi.fn()
const mockAddVideoToPlaylist = vi.fn()

vi.mock('@/api/playlists', () => ({
  useRemoveVideoFromPlaylist: () => ({ mutate: mockRemoveVideoFromPlaylist }),
  useAddVideoToPlaylist: () => ({ mutate: mockAddVideoToPlaylist }),
}))

const makeVideo = (id: number): Video => ({
  id,
  youtubeId: `yt${id}`,
  channelId: 1,
  channelName: 'Channel',
  channelYoutubeUrl: null,
  channelYoutubeId: null,
  channelAvatarUrl: null,
  title: `Video ${id}`,
  description: null,
  thumbnailUrl: null,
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
const v3 = makeVideo(3)

function renderPanel(props?: {
  onWatchLater?: (v: Video) => void
  onSaveToPlaylist?: (v: Video) => void
  bodyOnly?: boolean
}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <QueuePanel
          onWatchLater={props?.onWatchLater ?? vi.fn()}
          onSaveToPlaylist={props?.onSaveToPlaylist ?? vi.fn()}
          bodyOnly={props?.bodyOnly}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('QueuePanel', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockRemoveVideoFromPlaylist.mockReset()
    mockAddVideoToPlaylist.mockReset()
    usePlayerStore.setState({
      queue: [],
      currentPosition: 0,
      currentVideo: null,
      playerState: 'hidden',
      queueSourceName: null,
      queueSourceSlug: null,
    })
  })

  it('renders nothing when queue is empty', () => {
    const { container } = renderPanel()
    expect(container).toBeEmptyDOMElement()
  })

  it('renders queue items', () => {
    usePlayerStore.setState({
      queue: [v1, v2, v3],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    renderPanel()
    expect(screen.getByText('Video 1')).toBeInTheDocument()
    expect(screen.getByText('Video 2')).toBeInTheDocument()
    expect(screen.getByText('Video 3')).toBeInTheDocument()
  })

  it('renders only the queue list body when bodyOnly is enabled', () => {
    usePlayerStore.setState({
      queue: [v1, v2, v3],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    renderPanel({ bodyOnly: true })

    expect(screen.getByRole('list')).toBeInTheDocument()
    expect(screen.getByText('Video 1')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'player.queue' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'common.collapse' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /player\.clearQueue/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /player\.saveQueue/ })).not.toBeInTheDocument()
  })

  it('marks the active item with aria-current', () => {
    usePlayerStore.setState({
      queue: [v1, v2, v3],
      currentPosition: 1,
      currentVideo: v2,
      playerState: 'mini',
    })
    renderPanel()
    const items = screen.getAllByRole('listitem')
    expect(items[0]).not.toHaveAttribute('aria-current')
    expect(items[1]).toHaveAttribute('aria-current', 'true')
    expect(items[2]).not.toHaveAttribute('aria-current')
  })

  it('uses the active thumbnail dominant color for the active item background', () => {
    const activeVideo = {
      ...v2,
      thumbnailUrl: 'https://example.com/active.jpg',
    }

    mockUseDominantColor.mockReturnValue('12, 34, 56')
    usePlayerStore.setState({
      queue: [v1, activeVideo, v3],
      currentPosition: 1,
      currentVideo: activeVideo,
      playerState: 'mini',
    })

    renderPanel()

    const items = screen.getAllByRole('listitem')
    expect(mockUseDominantColor).toHaveBeenCalledWith('https://example.com/active.jpg')
    expect(items[1]).toHaveStyle({ '--dominant-color': '12, 34, 56' })
    expect(items[0]).not.toHaveStyle({ '--dominant-color': '12, 34, 56' })
  })

  it('calls play when clicking a queue item', async () => {
    const user = userEvent.setup()
    usePlayerStore.setState({
      queue: [v1, v2],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    const mockPlay = vi.fn()
    usePlayerStore.setState({ play: mockPlay } as unknown as typeof usePlayerStore extends {
      setState: (s: infer S) => void
    }
      ? S
      : never)
    renderPanel()
    await user.click(screen.getByText('Video 2'))
    expect(mockPlay).toHaveBeenCalledWith(v2)
  })

  it('does not call play when clicking the channel in the queue item', async () => {
    const user = userEvent.setup()
    const mockPlay = vi.fn()
    usePlayerStore.setState({
      queue: [v1, v2],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    usePlayerStore.setState({ play: mockPlay } as unknown as typeof usePlayerStore extends {
      setState: (s: infer S) => void
    }
      ? S
      : never)
    renderPanel()

    await user.click(screen.getAllByText('Channel')[0])

    expect(mockPlay).not.toHaveBeenCalled()
  })

  it('renders watch progress in the queue thumbnail', () => {
    usePlayerStore.setState({
      queue: [
        {
          ...v1,
          duration: 200,
          savedPosition: 50,
        },
        v2,
      ],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })

    renderPanel()

    expect(screen.getByRole('progressbar', { name: 'videoCard.watchProgress' })).toBeInTheDocument()
  })

  it('shows the now playing overlay for the active queue item', () => {
    usePlayerStore.setState({
      queue: [v1, v2],
      currentPosition: 0,
      currentVideo: v1,
      isPlaying: true,
      playerState: 'mini',
    })

    renderPanel()

    expect(screen.getByText('player.nowPlaying')).toBeInTheDocument()
  })

  it('renders a three-dot menu button for each item', () => {
    usePlayerStore.setState({
      queue: [v1, v2],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    renderPanel()
    const menuButtons = screen.getAllByRole('button', {
      name: /player\.queueItemOptions/,
    })
    expect(menuButtons).toHaveLength(2)
  })

  it('reorders queue items with drag and drop', () => {
    usePlayerStore.setState({
      queue: [v1, v2, v3],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    renderPanel()
    const handles = screen.getAllByRole('button', { name: /player\.reorderQueueItem/ })
    const items = screen.getAllByRole('listitem')

    fireEvent.dragStart(handles[2])
    fireEvent.dragOver(items[0])
    fireEvent.drop(items[0])

    expect(usePlayerStore.getState().queue.map((video) => video.id)).toEqual([3, 1, 2])
  })

  it('reorders queue items downward with drag and drop', () => {
    usePlayerStore.setState({
      queue: [v1, v2, v3],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    renderPanel()
    const handles = screen.getAllByRole('button', { name: /player\.reorderQueueItem/ })
    const items = screen.getAllByRole('listitem')

    fireEvent.dragStart(handles[0])
    fireEvent.dragOver(items[2])
    fireEvent.drop(items[2])

    expect(usePlayerStore.getState().queue.map((video) => video.id)).toEqual([2, 3, 1])
  })

  it('reorders a queue item immediately after the hovered next item', () => {
    usePlayerStore.setState({
      queue: [v1, v2, v3],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    renderPanel()
    const handles = screen.getAllByRole('button', { name: /player\.reorderQueueItem/ })
    const items = screen.getAllByRole('listitem')

    fireEvent.dragStart(handles[0])
    fireEvent.dragOver(items[1])
    fireEvent.drop(items[1])

    expect(usePlayerStore.getState().queue.map((video) => video.id)).toEqual([2, 1, 3])
  })

  it('still reorders when dragend fires before drop', () => {
    usePlayerStore.setState({
      queue: [v1, v2, v3],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    renderPanel()
    const handles = screen.getAllByRole('button', { name: /player\.reorderQueueItem/ })
    const items = screen.getAllByRole('listitem')

    fireEvent.dragStart(handles[0])
    fireEvent.dragOver(items[1])
    fireEvent.dragEnd(handles[0])
    fireEvent.drop(items[1])

    expect(usePlayerStore.getState().queue.map((video) => video.id)).toEqual([2, 1, 3])
  })

  it('still reorders when drag cleanup has run before drop', () => {
    vi.useFakeTimers()
    usePlayerStore.setState({
      queue: [v1, v2, v3],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    renderPanel()
    const handles = screen.getAllByRole('button', { name: /player\.reorderQueueItem/ })
    const items = screen.getAllByRole('listitem')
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
      fireEvent.dragOver(items[1], { dataTransfer })
      fireEvent.dragEnd(handles[0])
      act(() => {
        vi.runOnlyPendingTimers()
      })
      fireEvent.drop(items[1], { dataTransfer })

      expect(usePlayerStore.getState().queue.map((video) => video.id)).toEqual([2, 1, 3])
    } finally {
      vi.useRealTimers()
    }
  })

  it('commits the last hovered target when the drop lands back on the dragged item', () => {
    usePlayerStore.setState({
      queue: [v1, v2, v3],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    renderPanel()
    const handles = screen.getAllByRole('button', { name: /player\.reorderQueueItem/ })
    const items = screen.getAllByRole('listitem')

    fireEvent.dragStart(handles[0])
    fireEvent.dragOver(items[1])
    fireEvent.drop(items[0])

    expect(usePlayerStore.getState().queue.map((video) => video.id)).toEqual([2, 1, 3])
  })

  it('cancels the pending reorder when dragging back over the source item before drop', () => {
    usePlayerStore.setState({
      queue: [v1, v2, v3],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    renderPanel()
    const handles = screen.getAllByRole('button', { name: /player\.reorderQueueItem/ })
    const items = screen.getAllByRole('listitem')

    fireEvent.dragStart(handles[0])
    fireEvent.dragOver(items[1])
    fireEvent.dragOver(items[0])
    fireEvent.drop(items[0])

    expect(usePlayerStore.getState().queue.map((video) => video.id)).toEqual([1, 2, 3])
  })

  it('cancels the pending reorder when dragging back over the source item before dragend', () => {
    usePlayerStore.setState({
      queue: [v1, v2, v3],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    renderPanel()
    const handles = screen.getAllByRole('button', { name: /player\.reorderQueueItem/ })
    const items = screen.getAllByRole('listitem')

    fireEvent.dragStart(handles[0])
    fireEvent.dragOver(items[1])
    fireEvent.dragOver(items[0])
    fireEvent.dragEnd(handles[0])

    expect(usePlayerStore.getState().queue.map((video) => video.id)).toEqual([1, 2, 3])
  })

  it('commits the last hovered target from dragend when no drop event is handled', () => {
    usePlayerStore.setState({
      queue: [v1, v2, v3],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    renderPanel()
    const handles = screen.getAllByRole('button', { name: /player\.reorderQueueItem/ })
    const items = screen.getAllByRole('listitem')

    fireEvent.dragStart(handles[0])
    fireEvent.dragOver(items[1])
    fireEvent.dragEnd(handles[0])

    expect(usePlayerStore.getState().queue.map((video) => video.id)).toEqual([2, 1, 3])
  })

  it('shows the drop position while dragging over an item', () => {
    usePlayerStore.setState({
      queue: [v1, v2, v3],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    renderPanel()
    const handles = screen.getAllByRole('button', { name: /player\.reorderQueueItem/ })
    const items = screen.getAllByRole('listitem')

    fireEvent.dragStart(handles[0])
    fireEvent.dragOver(items[2])

    expect(items[2]).toHaveAttribute('data-drop-position', 'after')
  })

  it('shifts impacted queue items while dragging over a lower position', () => {
    usePlayerStore.setState({
      queue: [v1, v2, v3],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    renderPanel()
    const handles = screen.getAllByRole('button', { name: /player\.reorderQueueItem/ })
    const items = screen.getAllByRole('listitem')

    fireEvent.dragStart(handles[0])
    fireEvent.dragOver(items[2])

    expect(items[1]).toHaveAttribute('data-preview-shift', 'up')
    expect(items[2]).toHaveAttribute('data-preview-shift', 'up')
  })

  it('writes drag data when starting mouse reordering', () => {
    usePlayerStore.setState({
      queue: [v1, v2],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    renderPanel()
    const handle = screen.getAllByRole('button', { name: /player\.reorderQueueItem/ })[0]
    const dataTransfer = {
      effectAllowed: '',
      setData: vi.fn(),
      setDragImage: vi.fn(),
    }

    fireEvent.dragStart(handle, { dataTransfer })

    expect(dataTransfer.effectAllowed).toBe('move')
    expect(dataTransfer.setData).toHaveBeenCalledWith('text/plain', '0')
    const preview = dataTransfer.setDragImage.mock.calls[0]?.[0] as HTMLElement

    expect(preview).not.toBe(screen.getAllByRole('listitem')[0])
    expect(dataTransfer.setDragImage).toHaveBeenCalledWith(preview, 0, 0)
  })

  it('reorders queue items from the keyboard drag handle', async () => {
    vi.useFakeTimers()
    usePlayerStore.setState({
      queue: [v1, v2, v3],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    renderPanel()
    const handles = screen.getAllByRole('button', { name: /player\.reorderQueueItem/ })

    handles[2].focus()
    act(() => {
      fireEvent.keyDown(handles[2], { key: 'ArrowUp' })
      vi.advanceTimersByTime(140)
    })
    act(() => {
      fireEvent.keyDown(handles[2], { key: 'ArrowUp' })
      vi.advanceTimersByTime(140)
    })

    expect(usePlayerStore.getState().queue.map((video) => video.id)).toEqual([3, 1, 2])
    expect(screen.getAllByRole('button', { name: /player\.reorderQueueItem/ })[0]).toHaveFocus()
    act(() => {
      vi.runOnlyPendingTimers()
    })
    vi.useRealTimers()
  })

  it('exposes position and keyboard instructions on reorder handles', () => {
    usePlayerStore.setState({
      queue: [v1, v2],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    renderPanel()
    const handles = screen.getAllByRole('button', { name: /player\.reorderQueueItem/ })
    expect(handles[0]).toHaveAttribute('title', 'player.reorderQueueItemHint')
  })

  it('opens context menu with expected entries when clicking three-dot button', async () => {
    const user = userEvent.setup()
    usePlayerStore.setState({
      queue: [v1, v2],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    renderPanel()
    const menuButtons = screen.getAllByRole('button', {
      name: /player\.queueItemOptions/,
    })
    await user.click(menuButtons[0])
    expect(screen.getByText('feed.contextMenu.watchLater')).toBeInTheDocument()
    expect(screen.getByText('feed.contextMenu.saveToPlaylist')).toBeInTheDocument()
    expect(screen.getByText('player.removeFromQueue')).toBeInTheDocument()
  })

  it('calls onWatchLater when selecting Watch Later from context menu', async () => {
    const user = userEvent.setup()
    usePlayerStore.setState({
      queue: [v1, v2],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    const mockWatchLater = vi.fn()
    renderPanel({ onWatchLater: mockWatchLater })
    const menuButtons = screen.getAllByRole('button', {
      name: /player\.queueItemOptions/,
    })
    await user.click(menuButtons[0])
    await user.click(screen.getByText('feed.contextMenu.watchLater'))
    expect(mockWatchLater).toHaveBeenCalledWith(v1)
  })

  it('calls onSaveToPlaylist when selecting Save to playlist from context menu', async () => {
    const user = userEvent.setup()
    usePlayerStore.setState({
      queue: [v1, v2],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    const mockSaveToPlaylist = vi.fn()
    renderPanel({ onSaveToPlaylist: mockSaveToPlaylist })
    const menuButtons = screen.getAllByRole('button', {
      name: /player\.queueItemOptions/,
    })
    await user.click(menuButtons[0])
    await user.click(screen.getByText('feed.contextMenu.saveToPlaylist'))
    expect(mockSaveToPlaylist).toHaveBeenCalledWith(v1)
  })

  it('calls removeFromQueue when selecting Remove from context menu', async () => {
    const user = userEvent.setup()
    usePlayerStore.setState({
      queue: [v1, v2],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    const mockRemove = vi.fn()
    usePlayerStore.setState({
      removeFromQueue: mockRemove,
    } as unknown as typeof usePlayerStore extends { setState: (s: infer S) => void } ? S : never)
    renderPanel()
    const menuButtons = screen.getAllByRole('button', {
      name: /player\.queueItemOptions/,
    })
    await user.click(menuButtons[0])
    await user.click(screen.getByText('player.removeFromQueue'))
    expect(mockRemove).toHaveBeenCalledWith(v1.id)
  })

  it('calls clearQueue when clicking clear button', async () => {
    const user = userEvent.setup()
    usePlayerStore.setState({
      queue: [v1, v2],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    const mockClear = vi.fn()
    usePlayerStore.setState({ clearQueue: mockClear } as unknown as typeof usePlayerStore extends {
      setState: (s: infer S) => void
    }
      ? S
      : never)
    renderPanel()
    await user.click(screen.getByRole('button', { name: /player\.clearQueue/ }))
    expect(mockClear).toHaveBeenCalled()
  })

  it('renders nothing when queue has one video', () => {
    usePlayerStore.setState({
      queue: [v1],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    const { container } = renderPanel()
    expect(container).toBeEmptyDOMElement()
  })

  it('pushes removedFromQueue toast with undo action when removing via context menu', async () => {
    const user = userEvent.setup()
    usePlayerStore.setState({
      queue: [v1, v2],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    renderPanel()
    const menuButtons = screen.getAllByRole('button', {
      name: /player\.queueItemOptions/,
    })
    await user.click(menuButtons[0])
    await user.click(screen.getByText('player.removeFromQueue'))

    expect(mockPush).toHaveBeenCalledWith(
      'toast.removedFromQueue',
      'success',
      undefined,
      'Video 1',
      { label: 'toast.undo', onClick: expect.any(Function) },
      8000,
    )
  })

  it('undo on removedFromQueue toast re-adds video to queue', async () => {
    const user = userEvent.setup()
    usePlayerStore.setState({
      queue: [v1, v2],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
    })
    renderPanel()
    const menuButtons = screen.getAllByRole('button', {
      name: /player\.queueItemOptions/,
    })
    await user.click(menuButtons[0])
    await user.click(screen.getByText('player.removeFromQueue'))

    const undoFn = mockPush.mock.calls[0][4].onClick
    act(() => undoFn())

    const { queue } = usePlayerStore.getState()
    expect(queue.some((v) => v.id === v1.id)).toBe(true)
  })

  it('shows save/clear buttons and no repeat/shuffle for a non-playlist queue', () => {
    usePlayerStore.setState({
      queue: [v1, v2],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
      queueSourceSlug: null,
    })
    renderPanel()
    expect(screen.getByRole('button', { name: /player\.saveQueue/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /player\.clearQueue/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /player\.repeat/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /player\.shuffle/ })).not.toBeInTheDocument()
  })

  it('shows repeat/shuffle buttons instead of save/clear for a playlist queue', () => {
    usePlayerStore.setState({
      queue: [v1, v2],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
      queueSourceSlug: 'my-playlist',
      repeatMode: 'none',
      shuffleEnabled: false,
    })
    renderPanel()
    expect(screen.queryByRole('button', { name: /player\.saveQueue/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /player\.clearQueue/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'player.repeatOff' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'player.shuffleOff' })).toBeInTheDocument()
  })

  it('cycles repeat mode on click through the three states', async () => {
    const user = userEvent.setup()
    usePlayerStore.setState({
      queue: [v1, v2],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
      queueSourceSlug: 'my-playlist',
      repeatMode: 'none',
    })
    renderPanel()
    await user.click(screen.getByRole('button', { name: 'player.repeatOff' }))
    expect(usePlayerStore.getState().repeatMode).toBe('all')
    expect(screen.getByRole('button', { name: 'player.repeatAll' })).toBeInTheDocument()
  })

  it('toggles shuffle on click', async () => {
    const user = userEvent.setup()
    usePlayerStore.setState({
      queue: [v1, v2],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
      queueSourceSlug: 'my-playlist',
      shuffleEnabled: false,
    })
    renderPanel()
    await user.click(screen.getByRole('button', { name: 'player.shuffleOff' }))
    expect(usePlayerStore.getState().shuffleEnabled).toBe(true)
    expect(screen.getByRole('button', { name: 'player.shuffleOn' })).toBeInTheDocument()
  })

  it('navigates to the playlist and minimizes when clicking the title of a playlist queue', async () => {
    const user = userEvent.setup()
    usePlayerStore.setState({
      queue: [v1, v2],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'fullscreen',
      queueSourceName: 'My Playlist',
      queueSourceSlug: 'my-playlist',
    })
    renderPanel()
    await user.click(screen.getByRole('button', { name: 'player.goToPlaylist' }))
    expect(mockNavigate).toHaveBeenCalledWith('/playlists/my-playlist')
    expect(usePlayerStore.getState().isMinimizing).toBe(true)
  })

  it('title is not clickable for a non-playlist queue', () => {
    usePlayerStore.setState({
      queue: [v1, v2],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
      queueSourceName: null,
      queueSourceSlug: null,
    })
    renderPanel()
    expect(screen.getByText('player.queue').tagName).toBe('SPAN')
  })

  it('renders drag handles for a non-playlist queue', () => {
    usePlayerStore.setState({
      queue: [v1, v2],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
      queueSourceSlug: null,
    })
    renderPanel()
    expect(screen.queryAllByRole('button', { name: /player\.reorderQueueItem/ })).toHaveLength(2)
  })

  it('does not render drag handles for a playlist queue', () => {
    usePlayerStore.setState({
      queue: [v1, v2],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
      queueSourceSlug: 'my-playlist',
    })
    renderPanel()
    expect(screen.queryAllByRole('button', { name: /player\.reorderQueueItem/ })).toHaveLength(0)
  })

  it('does not reorder on drag and drop for a playlist queue', () => {
    usePlayerStore.setState({
      queue: [v1, v2, v3],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
      queueSourceSlug: 'my-playlist',
    })
    renderPanel()
    const items = screen.getAllByRole('listitem')

    fireEvent.dragStart(items[2])
    fireEvent.dragOver(items[0])
    fireEvent.drop(items[0])

    expect(usePlayerStore.getState().queue.map((video) => video.id)).toEqual([1, 2, 3])
  })

  it('shows "remove from playlist" and removes the video from the playlist for a playlist queue', async () => {
    const user = userEvent.setup()
    usePlayerStore.setState({
      queue: [v1, v2],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
      queueSourceName: 'My Playlist',
      queueSourceSlug: 'my-playlist',
    })
    renderPanel()
    const menuButtons = screen.getAllByRole('button', {
      name: /player\.queueItemOptions/,
    })
    await user.click(menuButtons[0])
    expect(screen.queryByText('player.removeFromQueue')).not.toBeInTheDocument()
    await user.click(screen.getByText('player.removeFromPlaylist'))

    expect(mockRemoveVideoFromPlaylist).toHaveBeenCalledWith(
      { playlistSlug: 'my-playlist', videoId: v1.id },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })

  it('removes the video from the queue and pushes a toast once the playlist removal succeeds', async () => {
    const user = userEvent.setup()
    usePlayerStore.setState({
      queue: [v1, v2],
      currentPosition: 0,
      currentVideo: v1,
      playerState: 'mini',
      queueSourceName: 'My Playlist',
      queueSourceSlug: 'my-playlist',
    })
    const mockRemove = vi.fn()
    usePlayerStore.setState({
      removeFromQueue: mockRemove,
    } as unknown as typeof usePlayerStore extends { setState: (s: infer S) => void } ? S : never)
    renderPanel()
    const menuButtons = screen.getAllByRole('button', {
      name: /player\.queueItemOptions/,
    })
    await user.click(menuButtons[0])
    await user.click(screen.getByText('player.removeFromPlaylist'))

    const onSuccess = mockRemoveVideoFromPlaylist.mock.calls[0][1].onSuccess
    act(() => onSuccess())

    expect(mockRemove).toHaveBeenCalledWith(v1.id)
    expect(mockPush).toHaveBeenCalledWith(
      'toast.removedFromPlaylist',
      'success',
      undefined,
      'Video 1',
      { label: 'toast.undo', onClick: expect.any(Function) },
      8000,
    )
  })
})
