import type { InfiniteData } from '@tanstack/react-query'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PlaylistWithVideos } from '@shared/schemas/playlist.schema'
import type { Video, VideoListResponse } from '@shared/schemas/video.schema'
import { queryKeys } from '@/lib/query-keys'
import { useUpdateVideoPosition } from '@/api/videos'

const mocks = vi.hoisted(() => ({
  patch: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  api: {
    patch: mocks.patch,
  },
}))

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
}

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
})

describe('useUpdateVideoPosition', () => {
  beforeEach(() => {
    mocks.patch.mockReset()
  })

  it('patches cached playlist detail videos with the new playback position', async () => {
    mocks.patch.mockResolvedValue(undefined)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    queryClient.setQueryData<PlaylistWithVideos>(queryKeys.playlists.detail('watch-later'), {
      id: 1,
      slug: 'watch-later',
      name: 'Watch Later',
      type: 'WATCH_LATER',
      thumbnailUrl: null,
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
      videoCount: 1,
      videos: [
        {
          id: 1,
          playlistId: 1,
          videoId: 10,
          position: 0,
          addedAt: '2024-01-01T00:00:00.000Z',
          video: {
            id: 10,
            youtubeId: 'abc123',
            channelId: 1,
            channelName: 'Channel',
            channelYoutubeUrl: null,
            channelYoutubeId: null,
            channelAvatarUrl: null,
            title: 'Video',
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
        },
      ],
    })

    const { result } = renderHook(() => useUpdateVideoPosition(), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate({ videoId: 10, position: 120, duration: 300 })

    await waitFor(() =>
      expect(mocks.patch).toHaveBeenCalledWith('/videos/10/position', {
        position: 120,
        duration: 300,
      }),
    )

    expect(
      queryClient.getQueryData<PlaylistWithVideos>(queryKeys.playlists.detail('watch-later'))
        ?.videos[0].video,
    ).toMatchObject({
      savedPosition: 120,
      duration: 300,
    })
  })

  it('removes a watched video from cached feed pages when requested', async () => {
    mocks.patch.mockResolvedValue(undefined)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const feedKey = queryKeys.videos.infiniteList({ limit: 30, hideWatched: true })
    queryClient.setQueryData<InfiniteData<VideoListResponse>>(feedKey, {
      pageParams: [1],
      pages: [
        {
          videos: [makeVideo(10), makeVideo(11)],
          total: 2,
          page: 1,
          limit: 30,
          totalPages: 1,
        },
      ],
    })

    const { result } = renderHook(() => useUpdateVideoPosition(), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate({
      videoId: 10,
      position: 300,
      duration: 300,
      hideFromFeedOnWatched: true,
    })

    await waitFor(() =>
      expect(mocks.patch).toHaveBeenCalledWith('/videos/10/position', {
        position: 300,
        duration: 300,
      }),
    )

    expect(
      queryClient.getQueryData<InfiniteData<VideoListResponse>>(feedKey)?.pages[0],
    ).toMatchObject({
      videos: [expect.objectContaining({ id: 11 })],
      total: 1,
    })
  })

  it('keeps a watched video in cached feed pages that do not hide watched videos', async () => {
    mocks.patch.mockResolvedValue(undefined)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const unfilteredFeedKey = queryKeys.videos.infiniteList({ limit: 30 })
    queryClient.setQueryData<InfiniteData<VideoListResponse>>(unfilteredFeedKey, {
      pageParams: [1],
      pages: [
        {
          videos: [makeVideo(10), makeVideo(11)],
          total: 2,
          page: 1,
          limit: 30,
          totalPages: 1,
        },
      ],
    })

    const { result } = renderHook(() => useUpdateVideoPosition(), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate({
      videoId: 10,
      position: 300,
      duration: 300,
      hideFromFeedOnWatched: true,
    })

    await waitFor(() =>
      expect(mocks.patch).toHaveBeenCalledWith('/videos/10/position', {
        position: 300,
        duration: 300,
      }),
    )

    expect(
      queryClient.getQueryData<InfiniteData<VideoListResponse>>(unfilteredFeedKey)?.pages[0],
    ).toMatchObject({
      videos: [
        expect.objectContaining({ id: 10, savedPosition: 300 }),
        expect.objectContaining({ id: 11 }),
      ],
      total: 2,
    })
  })
})
