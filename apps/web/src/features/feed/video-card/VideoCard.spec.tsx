import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Video } from '@shared/schemas/video.schema'
import { VideoCard } from '@/features/feed/video-card/VideoCard'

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

vi.mock('react-i18next', () => {
  const translations: Record<string, string> = {
    'player.nowPlaying': 'Lecture en cours',
    'player.pauseVideo': 'Mettre en pause {{title}}',
    'player.resumeVideo': 'Reprendre {{title}}',
    'videoCard.playTitle': 'Lire {{title}}',
  }

  return {
    useTranslation: () => ({
      t: (key: string, opts?: Record<string, unknown>) => {
        const value = translations[key] ?? key

        if (!opts) return value

        return Object.entries(opts).reduce(
          (result, [name, replacement]) => result.replace(`{{${name}}}`, String(replacement)),
          value,
        )
      },
      i18n: { language: 'fr', changeLanguage: vi.fn() },
    }),
  }
})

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
  viewCount: 1500,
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

    expect(screen.getByText('Lecture en cours')).toBeInTheDocument()
  })

  it('toggles playback when clicking the active feed video thumbnail', async () => {
    const user = userEvent.setup()
    const onPlay = vi.fn()
    mockCurrentVideo = video

    render(<VideoCard video={video} onPlay={onPlay} />)

    await user.click(screen.getAllByRole('button', { name: 'Reprendre Test Video' })[0])

    expect(mockTogglePlayback).toHaveBeenCalledTimes(1)
    expect(onPlay).not.toHaveBeenCalled()
  })

  it('starts playback when clicking the feed video title', async () => {
    const user = userEvent.setup()
    const onPlay = vi.fn()

    render(<VideoCard video={video} onPlay={onPlay} />)

    await user.click(screen.getByRole('button', { name: 'Lire Test Video' }))

    expect(onPlay).toHaveBeenCalledWith(video)
    expect(mockTogglePlayback).not.toHaveBeenCalled()
  })

  it('starts playback when activating the feed video title with the keyboard', async () => {
    const user = userEvent.setup()
    const onPlay = vi.fn()

    render(<VideoCard video={video} onPlay={onPlay} />)

    screen.getByRole('button', { name: 'Lire Test Video' }).focus()
    await user.keyboard('{Enter}')

    expect(onPlay).toHaveBeenCalledWith(video)
  })

  it('toggles playback when clicking the active feed video title', async () => {
    const user = userEvent.setup()
    const onPlay = vi.fn()
    mockCurrentVideo = video

    render(<VideoCard video={video} onPlay={onPlay} />)

    await user.click(screen.getAllByRole('button', { name: 'Reprendre Test Video' })[1])

    expect(mockTogglePlayback).toHaveBeenCalledTimes(1)
    expect(onPlay).not.toHaveBeenCalled()
  })

  it('starts playback when clicking the metadata line in the feed card', async () => {
    const user = userEvent.setup()
    const onPlay = vi.fn()

    render(<VideoCard video={video} onPlay={onPlay} />)

    await user.click(screen.getByText(/videoCard\.viewCountK • relativeDate\./))

    expect(onPlay).toHaveBeenCalledWith(video)
    expect(mockTogglePlayback).not.toHaveBeenCalled()
  })

  it('does not start playback when clicking the channel in the feed card', async () => {
    const user = userEvent.setup()
    const onPlay = vi.fn()

    render(<VideoCard video={video} onPlay={onPlay} />)

    await user.click(screen.getByText('Test Channel'))

    expect(onPlay).not.toHaveBeenCalled()
    expect(mockTogglePlayback).not.toHaveBeenCalled()
  })

  it('shows view count and publication date on the line after the channel', () => {
    render(<VideoCard video={video} onPlay={vi.fn()} />)

    const meta = screen.getByText(/videoCard\.viewCountK • relativeDate\./)

    expect(meta.previousElementSibling).toHaveTextContent('Test Channel')
    expect(meta.textContent?.trimStart().startsWith('•')).toBe(false)
    expect(meta).toBeInTheDocument()
    expect(screen.queryByText(/ · /)).not.toBeInTheDocument()
  })

  it('hides the channel name when requested', () => {
    render(<VideoCard video={video} onPlay={vi.fn()} showChannelName={false} />)

    expect(screen.queryByText('Test Channel')).not.toBeInTheDocument()
    expect(screen.getByText(/videoCard\.viewCountK • relativeDate\./)).toBeInTheDocument()
  })

  it('uses an action-oriented label for the active feed video thumbnail', () => {
    mockCurrentVideo = video
    mockIsPlaying = true

    render(<VideoCard video={video} onPlay={vi.fn()} />)

    expect(
      screen.getAllByRole('button', { name: 'Mettre en pause Test Video' })[0],
    ).toBeInTheDocument()
  })

  it('does not start playback when clicking hover action buttons', async () => {
    const user = userEvent.setup()
    const onPlay = vi.fn()
    const onHide = vi.fn()
    const onWatchLater = vi.fn()
    const onAddToQueue = vi.fn()

    render(
      <VideoCard
        video={video}
        onPlay={onPlay}
        onHide={onHide}
        onWatchLater={onWatchLater}
        onAddToQueue={onAddToQueue}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'videoCard.hideTitle' }))
    expect(onHide).toHaveBeenCalledWith(video)
    expect(onPlay).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'videoCard.watchLaterTitle' }))
    expect(onWatchLater).toHaveBeenCalledWith(video)
    expect(onPlay).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'videoCard.addToQueueTitle' }))
    expect(onAddToQueue).toHaveBeenCalledWith(video)
    expect(onPlay).not.toHaveBeenCalled()
  })

  it('offers an unhide action on a hidden video', async () => {
    const user = userEvent.setup()
    const onHide = vi.fn()
    const hiddenVideo = { ...video, isHidden: true }

    render(<VideoCard video={hiddenVideo} onPlay={vi.fn()} onHide={onHide} />)

    expect(screen.queryByRole('button', { name: 'videoCard.hideTitle' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'videoCard.unhideTitle' }))
    expect(onHide).toHaveBeenCalledWith(hiddenVideo)
  })
})
