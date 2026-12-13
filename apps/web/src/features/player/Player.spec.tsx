import { act, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Video } from '@shared/schemas/video.schema'
import { ApiError } from '@/lib/api'
import type { YoutubeLink } from '@/lib/youtube'
import { PLAYER_STATE, usePlayerStore } from '@/stores/player-store'
import { Player } from '@/features/player/Player'
import styles from './Player.module.css'

const mockState = vi.hoisted(() => ({
  chapters: [] as Array<{ seconds: number; label: string }>,
  settings: { defaultPlaybackSpeed: 1, hideWatchedGlobal: false },
  updateVideoPosition: vi.fn(),
  materializeExternalVideo: vi.fn(),
  likeVideo: vi.fn(),
  unlikeVideo: vi.fn(),
  openWatchSession: vi.fn(),
  heartbeatSession: vi.fn(),
  closeWatchSession: vi.fn(),
  pushToast: vi.fn(),
  youtubeEmbedProps: null as { onEnd?: () => void } | null,
  playerSidePanelProps: null as { onPlayVideo?: (video: Video) => void } | null,
  videoDescriptionProps: null as { onYoutubeLinkClick?: (link: YoutubeLink) => void } | null,
}))

vi.mock('@/api/channels', () => ({
  useChannels: () => ({ data: [], isLoading: false }),
  useResolveChannel: () => ({ mutateAsync: vi.fn() }),
}))

vi.mock('@/hooks/use-focus-trap', () => ({
  useFocusTrap: () => ({ current: null }),
}))

vi.mock('@/hooks/use-channel-navigate-with-subscribe-check', () => ({
  useChannelNavigateWithSubscribeCheck: () => ({
    navigateToChannel: vi.fn(),
    pendingChannel: null,
    clearPendingChannel: vi.fn(),
  }),
}))

vi.mock('@/features/player/subscribe-confirm-dialog/SubscribeConfirmDialog', () => ({
  SubscribeConfirmDialog: () => null,
}))

vi.mock('@/api/settings', () => ({
  useSettings: () => ({ data: mockState.settings }),
}))

vi.mock('@/api/videos', () => ({
  useLikeVideo: () => ({ mutate: mockState.likeVideo, isPending: false }),
  useUnlikeVideo: () => ({ mutate: mockState.unlikeVideo, isPending: false }),
  useUpdateVideoPosition: () => ({ mutate: mockState.updateVideoPosition }),
  useMaterializeExternalVideo: () => ({ mutateAsync: mockState.materializeExternalVideo }),
}))

vi.mock('@/api/markers', () => ({
  useDeleteMarker: () => ({ mutate: vi.fn() }),
  useMarkers: () => ({ data: [] }),
  useCreateMarker: () => ({ mutate: vi.fn() }),
}))

vi.mock('@/api/history', () => ({
  useOpenWatchSession: () => ({ mutateAsync: mockState.openWatchSession }),
  useHeartbeatSession: () => ({ mutate: mockState.heartbeatSession }),
  useCloseWatchSession: () => ({ mutate: mockState.closeWatchSession }),
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: () => mockState.pushToast,
}))

vi.mock('@/lib/description-parser', () => ({
  extractChapters: () => mockState.chapters,
}))

vi.mock('@/lib/relative-date', () => ({
  formatRelativeDate: () => 'relative-date',
}))

vi.mock('@/lib/format-view-count', () => ({
  formatViewCount: () => '1 view',
}))

vi.mock('@/lib/metadata', () => ({
  joinMetadata: (parts: Array<string | null>) => parts.filter(Boolean).join(' • '),
}))

vi.mock('@/components/ui/icon-button/IconButton', () => ({
  IconButton: ({
    className,
    label,
    onClick,
  }: {
    className?: string
    label: string
    onClick?: () => void
  }) => (
    <button className={className} aria-label={label} onClick={onClick} type="button">
      {label}
    </button>
  ),
}))

vi.mock('./youtube-embed/YouTubeEmbed', () => ({
  YouTubeEmbed: (props: { onEnd?: () => void }) => {
    mockState.youtubeEmbedProps = props
    return <div data-testid="youtube-embed" />
  },
}))

vi.mock('./video-description/VideoDescription', () => ({
  VideoDescription: (props: { onYoutubeLinkClick?: (link: YoutubeLink) => void }) => {
    mockState.videoDescriptionProps = props
    return <div>video-description</div>
  },
}))

vi.mock('@/components/ui/collapsible-section/CollapsibleSection', () => ({
  CollapsibleSection: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))

vi.mock('./PlayerSidePanel', () => ({
  PlayerSidePanel: ({
    activeChapterSeconds,
    onPlayVideo,
  }: {
    activeChapterSeconds: number | null
    onPlayVideo: (video: Video) => void
  }) => {
    mockState.playerSidePanelProps = { onPlayVideo }
    return (
      <div data-testid="side-panel" data-active-chapter={activeChapterSeconds ?? ''}>
        side-panel
      </div>
    )
  },
}))

vi.mock('./queue/QueuePanel', () => ({
  QueuePanel: ({ bodyOnly }: { bodyOnly?: boolean }) => (
    <div data-testid="mini-queue-panel" data-body-only={bodyOnly ? 'true' : undefined}>
      mini-queue-panel
    </div>
  ),
}))

vi.mock('./markers/MarkerDialog', () => ({
  MarkerDialog: () => null,
}))

vi.mock('@/components/ui/channel-name-link/ChannelNameLink', () => ({
  ChannelNameLink: ({ channelName }: { channelName: string }) => <span>{channelName}</span>,
}))

vi.mock('@/components/ui/channel-avatar/ChannelAvatar', () => ({
  ChannelAvatar: () => <div>avatar</div>,
}))

vi.mock('@/hooks/use-video-actions', () => ({
  useVideoActions: () => ({
    handleWatchLater: vi.fn(),
    handleSaveToPlaylist: vi.fn(),
    playlistSelectorDialog: null,
  }),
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

function renderPlayer() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <Player />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Player', () => {
  beforeEach(() => {
    const video = makeVideo(1)
    mockState.chapters = []
    mockState.settings = { defaultPlaybackSpeed: 1, hideWatchedGlobal: false }
    mockState.updateVideoPosition.mockReset()
    mockState.materializeExternalVideo.mockReset()
    mockState.materializeExternalVideo.mockImplementation((youtubeId: string) =>
      Promise.resolve({ ...makeVideo(55), youtubeId }),
    )
    mockState.likeVideo.mockReset()
    mockState.unlikeVideo.mockReset()
    mockState.openWatchSession.mockReset()
    mockState.openWatchSession.mockImplementation(() => new Promise(() => {}))
    mockState.heartbeatSession.mockReset()
    mockState.closeWatchSession.mockReset()
    mockState.pushToast.mockReset()
    mockState.youtubeEmbedProps = null
    mockState.playerSidePanelProps = null
    mockState.videoDescriptionProps = null

    usePlayerStore.setState({
      currentVideo: video,
      playerState: PLAYER_STATE.MINI,
      queue: [video],
      currentPosition: 0,
      isPlaying: true,
      isMinimizing: false,
    })
    usePlayerStore.getState().setGetCurrentTime(null)
    usePlayerStore.getState().setGetDuration(null)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows persistent overlay controls when playback is paused', () => {
    usePlayerStore.setState({ isPlaying: false })

    const { container } = renderPlayer()
    const videoSection = container.getElementsByClassName(styles.videoSection)[0]

    expect(videoSection).toHaveClass(styles.controlsVisible)
  })

  it('keeps previous and next buttons rendered when paused in fullscreen', () => {
    const firstVideo = makeVideo(1)
    const secondVideo = makeVideo(2)
    const thirdVideo = makeVideo(3)

    usePlayerStore.setState({
      currentVideo: secondVideo,
      playerState: PLAYER_STATE.FULLSCREEN,
      queue: [firstVideo, secondVideo, thirdVideo],
      currentPosition: 1,
      isPlaying: false,
    })

    renderPlayer()

    expect(screen.getByRole('button', { name: 'player.prevVideo' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'player.nextVideo' })).toBeInTheDocument()
  })

  it('keeps overlay controls hover-only while playback is active', () => {
    const { container } = renderPlayer()
    const videoSection = container.getElementsByClassName(styles.videoSection)[0]

    expect(videoSection).not.toHaveClass(styles.controlsVisible)
  })

  it('replaces the current video when playing a suggestion with no active queue', () => {
    const nextVideo = makeVideo(2)

    renderPlayer()
    act(() => {
      mockState.playerSidePanelProps?.onPlayVideo?.(nextVideo)
    })

    const { queue, currentVideo, currentPosition } = usePlayerStore.getState()
    expect(queue.map((video) => video.id)).toEqual([2])
    expect(currentVideo?.id).toBe(2)
    expect(currentPosition).toBe(0)
  })

  it('plays a video link clicked in the description at its offset', async () => {
    renderPlayer()

    await act(async () => {
      mockState.videoDescriptionProps?.onYoutubeLinkClick?.({
        kind: 'video',
        youtubeId: 's3RdriI6sa0',
        startSeconds: 90,
      })
    })

    const { currentVideo, pendingStart } = usePlayerStore.getState()
    expect(currentVideo?.id).toBe(55)
    expect(pendingStart).toBe(90)
  })

  it('materializes an ephemeral video on the first action and clears the ephemeral flag', async () => {
    const ephemeral: Video = { ...makeVideo(-1), youtubeId: 'ytExt', isEphemeral: true }
    usePlayerStore.setState({
      currentVideo: ephemeral,
      queue: [ephemeral],
      currentPosition: 0,
    })

    renderPlayer()
    await userEvent.click(screen.getByRole('button', { name: 'player.like' }))

    await waitFor(() => expect(mockState.likeVideo).toHaveBeenCalledWith(55, expect.anything()))
    expect(mockState.materializeExternalVideo).toHaveBeenCalledWith('ytExt')

    const { currentVideo } = usePlayerStore.getState()
    expect(currentVideo?.id).toBe(55)
    expect(currentVideo?.isEphemeral).toBe(false)
  })

  it('queues a suggestion next and switches playback to it when a queue is active', () => {
    const firstVideo = makeVideo(1)
    const secondVideo = makeVideo(2)
    const nextVideo = makeVideo(3)

    usePlayerStore.setState({
      currentVideo: firstVideo,
      queue: [firstVideo, secondVideo],
      currentPosition: 0,
    })

    renderPlayer()
    act(() => {
      mockState.playerSidePanelProps?.onPlayVideo?.(nextVideo)
    })

    const { queue, currentVideo, currentPosition } = usePlayerStore.getState()
    expect(queue.map((video) => video.id)).toEqual([1, 3, 2])
    expect(currentVideo?.id).toBe(3)
    expect(currentPosition).toBe(1)
  })

  it('passes the latest reached chapter to the side panel', () => {
    vi.useFakeTimers()
    mockState.chapters = [
      { seconds: 0, label: 'Intro' },
      { seconds: 80, label: 'Main topic' },
      { seconds: 140, label: 'Wrap up' },
    ]
    usePlayerStore.getState().setGetCurrentTime(() => 95)

    renderPlayer()

    act(() => {
      vi.advanceTimersByTime(500)
    })

    expect(screen.getByTestId('side-panel')).toHaveAttribute('data-active-chapter', '80')
  })

  it('marks ended videos as watched and requests feed removal when hide watched is enabled', () => {
    const video = { ...makeVideo(1), duration: 300 }
    mockState.settings = { defaultPlaybackSpeed: 1, hideWatchedGlobal: true }
    usePlayerStore.setState({ currentVideo: video, queue: [video] })
    usePlayerStore.getState().setGetCurrentTime(() => 299)
    usePlayerStore.getState().setGetDuration(() => 300)

    renderPlayer()

    act(() => {
      mockState.youtubeEmbedProps?.onEnd?.()
    })

    expect(mockState.updateVideoPosition).toHaveBeenCalledWith({
      videoId: 1,
      position: 300,
      duration: 300,
      hideFromFeedOnWatched: true,
    })
  })

  it('seeks to 0 instead of advancing when repeatMode is one and the video ends', () => {
    const video = makeVideo(1)
    const nextVideo = makeVideo(2)
    const mockSeekTo = vi.fn()
    usePlayerStore.setState({
      currentVideo: video,
      queue: [video, nextVideo],
      currentPosition: 0,
      playerState: 'mini',
      repeatMode: 'one',
      seekTo: mockSeekTo,
    } as unknown as typeof usePlayerStore extends { setState: (s: infer S) => void } ? S : never)

    renderPlayer()

    act(() => {
      mockState.youtubeEmbedProps?.onEnd?.()
    })

    expect(mockSeekTo).toHaveBeenCalledWith(0)
    expect(usePlayerStore.getState().currentVideo?.id).toBe(1)
    expect(usePlayerStore.getState().currentPosition).toBe(0)
  })

  it('closes a session whose open request resolves after switching videos', async () => {
    let resolveFirstOpen:
      | ((value: { id: number; videoId: number; startedAt: string }) => void)
      | null = null
    mockState.openWatchSession.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirstOpen = resolve
        }),
    )
    usePlayerStore.getState().setGetCurrentTime(() => 12)

    renderPlayer()

    const nextVideo = makeVideo(2)

    act(() => {
      usePlayerStore.setState({ currentVideo: nextVideo, queue: [nextVideo], currentPosition: 0 })
    })

    await act(async () => {
      resolveFirstOpen?.({
        id: 99,
        videoId: 1,
        startedAt: new Date().toISOString(),
      })
    })

    expect(mockState.closeWatchSession).toHaveBeenCalledWith(
      { sessionId: 99, position: 12, watchedDuration: 0 },
      { onError: expect.any(Function) },
    )
  })

  it('toggles the mini queue panel from the mini controls', async () => {
    const user = userEvent.setup()
    const firstVideo = makeVideo(1)
    const secondVideo = makeVideo(2)
    usePlayerStore.setState({
      currentVideo: firstVideo,
      queue: [firstVideo, secondVideo],
      currentPosition: 0,
    })

    const { container } = renderPlayer()
    const miniControls = container.getElementsByClassName(styles.miniControls)[0]

    expect(screen.queryByTestId('mini-queue-panel')).not.toBeInTheDocument()
    expect(container.firstElementChild).not.toHaveAttribute('data-mini-queue-open', 'true')
    expect(miniControls).not.toHaveAttribute('data-mini-queue-open', 'true')
    expect(miniControls).not.toHaveAttribute('data-mini-queue-transition', 'true')

    await user.click(screen.getByRole('button', { name: 'player.showQueue' }))

    expect(screen.getByTestId('mini-queue-panel')).toHaveAttribute('data-body-only', 'true')
    expect(container.firstElementChild).toHaveAttribute('data-mini-queue-open', 'true')
    expect(miniControls).toHaveAttribute('data-mini-queue-open', 'true')
    expect(miniControls).toHaveAttribute('data-mini-queue-transition', 'true')

    act(() => {
      const event = new Event('transitionend', { bubbles: true })
      Object.defineProperty(event, 'propertyName', { value: 'height' })
      miniControls.dispatchEvent(event)
    })

    expect(miniControls).not.toHaveAttribute('data-mini-queue-transition', 'true')

    await user.click(screen.getByRole('button', { name: 'player.hideQueue' }))

    expect(screen.queryByTestId('mini-queue-panel')).not.toBeInTheDocument()
    expect(container.firstElementChild).not.toHaveAttribute('data-mini-queue-open', 'true')
    expect(miniControls).not.toHaveAttribute('data-mini-queue-open', 'true')
    expect(miniControls).toHaveAttribute('data-mini-queue-transition', 'true')
  })

  it('treats stale unlike misses as an already unliked video', async () => {
    const user = userEvent.setup()
    const video = { ...makeVideo(1), isLiked: true }
    mockState.unlikeVideo.mockImplementation((_videoId, options) => {
      options.onError(new ApiError('Not found', 404))
    })
    usePlayerStore.setState({ currentVideo: video, queue: [video] })

    renderPlayer()

    await user.click(screen.getByRole('button', { name: 'player.unlike' }))

    expect(usePlayerStore.getState().currentVideo?.isLiked).toBe(false)
    expect(mockState.pushToast).toHaveBeenCalledWith(
      'toast.unliked',
      'success',
      undefined,
      'Video 1',
    )
  })
})
