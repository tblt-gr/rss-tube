import { render } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Video } from '@shared/schemas/video.schema'
import { PLAYER_STATE, usePlayerStore } from '@/stores/player-store'
import { Player } from './Player'
import styles from './Player.module.css'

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

vi.mock('@/components/ui/subscribe-confirm-dialog/SubscribeConfirmDialog', () => ({
  SubscribeConfirmDialog: () => null,
}))

vi.mock('@/api/settings', () => ({
  useSettings: () => ({ data: { defaultPlaybackSpeed: 1 } }),
}))

vi.mock('@/api/videos', () => ({
  useLikeVideo: () => ({ mutate: vi.fn(), isPending: false }),
  useUnlikeVideo: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateVideoPosition: () => ({ mutate: vi.fn() }),
}))

vi.mock('@/api/markers', () => ({
  useDeleteMarker: () => ({ mutate: vi.fn() }),
  useMarkers: () => ({ data: [] }),
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: () => vi.fn(),
}))

vi.mock('@/lib/description-parser', () => ({
  extractChapters: () => [],
}))

vi.mock('@/lib/relative-date', () => ({
  formatRelativeDate: () => 'relative-date',
}))

vi.mock('@/lib/format-view-count.js', () => ({
  formatViewCount: () => '1 view',
}))

vi.mock('@/lib/metadata.js', () => ({
  joinMetadata: (parts: Array<string | null>) => parts.filter(Boolean).join(' • '),
}))

vi.mock('@/components/ui/icon-button/IconButton.js', () => ({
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

vi.mock('./youtube-embed/YouTubeEmbed.js', () => ({
  YouTubeEmbed: () => <div data-testid="youtube-embed" />,
}))

vi.mock('./video-description/VideoDescription', () => ({
  VideoDescription: () => <div>video-description</div>,
}))

vi.mock('@/components/ui/collapsible-section/CollapsibleSection', () => ({
  CollapsibleSection: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))

vi.mock('./PlayerSidePanel', () => ({
  PlayerSidePanel: () => <div>side-panel</div>,
}))

vi.mock('./markers/AddMarkerDialog', () => ({
  AddMarkerDialog: () => null,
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
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Player />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Player', () => {
  beforeEach(() => {
    const video = makeVideo(1)

    usePlayerStore.setState({
      currentVideo: video,
      playerState: PLAYER_STATE.MINI,
      queue: [video],
      currentPosition: 0,
      isPlaying: true,
      isMinimizing: false,
    })
  })

  it('shows persistent overlay controls when playback is paused', () => {
    usePlayerStore.setState({ isPlaying: false })

    const { container } = renderPlayer()
    const videoSection = container.getElementsByClassName(styles.videoSection)[0]

    expect(videoSection).toHaveClass(styles.controlsVisible)
  })

  it('keeps overlay controls hover-only while playback is active', () => {
    const { container } = renderPlayer()
    const videoSection = container.getElementsByClassName(styles.videoSection)[0]

    expect(videoSection).not.toHaveClass(styles.controlsVisible)
  })
})
