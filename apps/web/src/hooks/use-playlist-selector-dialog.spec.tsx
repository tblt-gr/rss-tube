import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Video } from '@shared/schemas/video.schema'
import { usePlaylistSelectorDialog } from '@/hooks/use-playlist-selector-dialog'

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

describe('usePlaylistSelectorDialog', () => {
  it('opens the selector dialog for a video', () => {
    const { result } = renderHook(() => usePlaylistSelectorDialog())

    expect(result.current.playlistSelectorDialog).toBeNull()

    act(() => result.current.openPlaylistSelector(video))

    expect(result.current.playlistSelectorDialog).not.toBeNull()
  })
})
