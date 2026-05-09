import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Video } from '@shared/schemas/video.schema'
import { VideoCard } from './VideoCard'

const mockTogglePlayback = vi.fn()
let mockCurrentVideo: Video | null = null
let mockIsPlaying = false

vi.mock('@/stores/player-store', () => ({
  usePlayerStore: (
    selector: (s: {
      currentVideo: Video | null
      isPlaying: boolean
      togglePlayback: typeof mockTogglePlayback
    }) => unknown,
  ) =>
    selector({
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

const video: Video = {
  id: 1,
  youtubeId: 'video-1',
  channelId: 1,
  channelName: 'Test Channel',
  channelYoutubeUrl: null,
  channelYoutubeId: null,
  channelAvatarUrl: null,
  title: 'Test Video',
  description: null,
  thumbnailUrl: 'https://example.com/thumb.jpg',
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
}

describe('VideoCard', () => {
  beforeEach(() => {
    mockTogglePlayback.mockReset()
    mockCurrentVideo = null
    mockIsPlaying = false
  })

  it('shows the now playing overlay for the active feed video', () => {
    mockCurrentVideo = video
    mockIsPlaying = true

    render(<VideoCard video={video} onPlay={vi.fn()} />)

    expect(screen.getByText('player.nowPlaying')).toBeInTheDocument()
  })

  it('toggles playback when clicking the active feed video thumbnail', async () => {
    const user = userEvent.setup()
    const onPlay = vi.fn()
    mockCurrentVideo = video

    render(<VideoCard video={video} onPlay={onPlay} />)

    await user.click(screen.getByRole('button', { name: 'player.resumeVideo' }))

    expect(mockTogglePlayback).toHaveBeenCalledTimes(1)
    expect(onPlay).not.toHaveBeenCalled()
  })

  it('uses an action-oriented label for the active feed video thumbnail', () => {
    mockCurrentVideo = video
    mockIsPlaying = true

    render(<VideoCard video={video} onPlay={vi.fn()} />)

    expect(screen.getByRole('button', { name: 'player.pauseVideo' })).toBeInTheDocument()
  })
})
