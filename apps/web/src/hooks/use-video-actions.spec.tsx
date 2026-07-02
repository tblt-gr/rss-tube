import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Video } from '@shared/schemas/video.schema'
import { ApiError } from '@/lib/api'
import { useVideoActions } from '@/hooks/use-video-actions'

const mockAddToQueue = vi.fn()
const mockPush = vi.fn()
const mockAddVideoToPlaylist = vi.fn()
const mockRemoveVideoFromPlaylist = vi.fn()

vi.mock('@/stores/player-store', () => ({
  usePlayerStore: (selector: (state: { addToQueue: typeof mockAddToQueue }) => unknown) =>
    selector({ addToQueue: mockAddToQueue }),
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (state: { push: typeof mockPush }) => unknown) =>
    selector({ push: mockPush }),
}))

vi.mock('@/api/playlists', () => ({
  usePlaylists: () => ({
    data: [{ slug: 'watch-later', name: 'Watch Later', type: 'WATCH_LATER' }],
  }),
  useAddVideoToPlaylist: () => ({ mutate: mockAddVideoToPlaylist }),
  useRemoveVideoFromPlaylist: () => ({ mutate: mockRemoveVideoFromPlaylist }),
}))

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}))

const video: Video = {
  id: 1,
  youtubeId: 'video-1',
  channelId: 1,
  channelName: 'Channel',
  channelYoutubeUrl: null,
  channelYoutubeId: null,
  channelAvatarUrl: null,
  title: 'Video',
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

describe('useVideoActions', () => {
  beforeEach(() => {
    mockAddToQueue.mockReset()
    mockAddToQueue.mockReturnValue(true)
    mockPush.mockReset()
    mockAddVideoToPlaylist.mockReset()
  })

  it('adds a video to the queue with the standard toast', () => {
    const { result } = renderHook(() => useVideoActions())

    act(() => result.current.handleAddToQueue(video))

    expect(mockAddToQueue).toHaveBeenCalledWith(video)
    expect(mockPush).toHaveBeenCalledWith('toast.addedToQueue', 'success', 'https://example.com/thumb.jpg', 'Video')
  })

  it('shows an already-in-queue toast when the video is already queued', () => {
    mockAddToQueue.mockReturnValue(false)
    const { result } = renderHook(() => useVideoActions())

    act(() => result.current.handleAddToQueue(video))

    expect(mockPush).toHaveBeenCalledWith('toast.alreadyInQueue', 'success', 'https://example.com/thumb.jpg', 'Video')
  })

  it('adds a video to Watch Later and handles duplicate responses', () => {
    const { result } = renderHook(() => useVideoActions())

    act(() => result.current.handleWatchLater(video))

    expect(mockAddVideoToPlaylist).toHaveBeenCalledWith(
      { playlistSlug: 'watch-later', videoId: 1 },
      expect.objectContaining({
        onSuccess: expect.any(Function),
        onError: expect.any(Function),
      }),
    )

    const options = mockAddVideoToPlaylist.mock.calls[0][1]

    act(() => options.onSuccess())
    expect(mockPush).toHaveBeenCalledWith(
      'toast.addedToWatchLater',
      'success',
      'https://example.com/thumb.jpg',
      'Video',
      { label: 'toast.undo', onClick: expect.any(Function) },
    )

    act(() => options.onError(new ApiError('Duplicate', 409)))
    expect(mockPush).toHaveBeenCalledWith(
      'toast.alreadyInWatchLater',
      'success',
      'https://example.com/thumb.jpg',
      'Video',
    )
  })

  it('builds the standard menu items and opens the playlist selector dialog', () => {
    const { result } = renderHook(() => useVideoActions())

    const items = result.current.createStandardVideoMenuItems(video)

    expect(items.map((item) => ('separator' in item ? 'separator' : item.label))).toEqual([
      'feed.contextMenu.addToQueue',
      'feed.contextMenu.watchLater',
      'feed.contextMenu.saveToPlaylist',
    ])

    const saveToPlaylist = items[2]
    if ('separator' in saveToPlaylist) throw new Error('Expected action')

    act(() => saveToPlaylist.onClick())

    expect(result.current.playlistSelectorDialog).not.toBeNull()
  })
})
