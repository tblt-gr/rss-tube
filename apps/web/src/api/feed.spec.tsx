import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Category } from '@shared/schemas/category.schema'
import type { Video, VideoListResponse } from '@shared/schemas/video.schema'
import { useCategories } from '@/api/categories'
import { useFeedVideos, useFeedVideoTotal, useHideVideo, useInfiniteFeedVideos } from '@/api/feed'
import { queryKeys } from '@/lib/query-keys'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  patch: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  api: {
    get: mocks.get,
    patch: mocks.patch,
  },
}))

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
}

const category: Category = {
  id: 1,
  name: 'Music',
  position: 0,
  muted: false,
  channelCount: 1,
  videoCount: 2,
  createdAt: '2024-01-01T00:00:00.000Z',
}

const video: Video = {
  id: 10,
  youtubeId: 'video10',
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
}

describe('useHideVideo', () => {
  beforeEach(() => {
    mocks.get.mockReset()
    mocks.patch.mockReset()
  })

  it.each([
    { action: 'hiding', isHidden: true, initialCount: 2, updatedCount: 1 },
    { action: 'unhiding', isHidden: false, initialCount: 1, updatedCount: 2 },
  ])(
    'refreshes category counts after $action a video',
    async ({ isHidden, initialCount, updatedCount }) => {
      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
      })
      queryClient.setQueryData(queryKeys.categories.list(), [
        { ...category, videoCount: initialCount },
      ])
      mocks.patch.mockResolvedValue({ ...video, isHidden })
      mocks.get.mockResolvedValue([{ ...category, videoCount: updatedCount }])

      const { result } = renderHook(
        () => ({ categories: useCategories(), hideVideo: useHideVideo() }),
        { wrapper: createWrapper(queryClient) },
      )

      act(() => result.current.hideVideo.mutate({ id: video.id, isHidden }))

      await waitFor(() => {
        expect(result.current.categories.data?.[0].videoCount).toBe(updatedCount)
      })
      expect(mocks.get).toHaveBeenCalledWith('/categories')
    },
  )

  it.each([
    { action: 'hiding', isHidden: true, initialTotal: 2, updatedTotal: 1 },
    { action: 'unhiding', isHidden: false, initialTotal: 1, updatedTotal: 2 },
  ])(
    'refreshes the feed total after $action a video',
    async ({ isHidden, initialTotal, updatedTotal }) => {
      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
      })
      queryClient.setQueryData(queryKeys.categories.videoTotal({}), { total: initialTotal })
      mocks.patch.mockResolvedValue({ ...video, isHidden })
      mocks.get.mockResolvedValue({ total: updatedTotal })

      const { result } = renderHook(
        () => ({ videoTotal: useFeedVideoTotal({}), hideVideo: useHideVideo() }),
        { wrapper: createWrapper(queryClient) },
      )

      act(() => result.current.hideVideo.mutate({ id: video.id, isHidden }))

      await waitFor(() => expect(result.current.videoTotal.data?.total).toBe(updatedTotal))
      expect(mocks.get).toHaveBeenCalledWith('/videos/count')
    },
  )

  it('keeps category counts and restores the video cache when the mutation fails', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const feedKey = queryKeys.videos.list({ limit: 30 })
    const feed: VideoListResponse = {
      videos: [video],
      total: 1,
      page: 1,
      limit: 30,
      totalPages: 1,
    }
    queryClient.setQueryData(queryKeys.categories.list(), [category])
    queryClient.setQueryData(feedKey, feed)
    mocks.patch.mockRejectedValue(new Error('Request failed'))

    const { result } = renderHook(
      () => ({ categories: useCategories(), hideVideo: useHideVideo() }),
      { wrapper: createWrapper(queryClient) },
    )

    act(() => result.current.hideVideo.mutate({ id: video.id, isHidden: true }))

    await waitFor(() => expect(result.current.hideVideo.isError).toBe(true))
    expect(queryClient.getQueryData(feedKey)).toEqual(feed)
    expect(result.current.categories.data?.[0].videoCount).toBe(category.videoCount)
    expect(mocks.get).not.toHaveBeenCalled()
  })
})

describe('feed queries', () => {
  beforeEach(() => {
    mocks.get.mockReset()
  })

  it('requests the feed total with the search query and hide watched filter', async () => {
    mocks.get.mockResolvedValue({ total: 4 })
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    const { result } = renderHook(() => useFeedVideoTotal({ q: 'garden', hideWatched: true }), {
      wrapper: createWrapper(queryClient),
    })

    await waitFor(() => expect(result.current.data?.total).toBe(4))
    expect(mocks.get).toHaveBeenCalledWith('/videos/count?q=garden&hideWatched=true')
  })

  it('keeps infinite feed cache separate from single-page feed cache', async () => {
    mocks.get.mockResolvedValue({
      videos: [],
      page: 1,
      totalPages: 1,
      total: 0,
      limit: 10,
    })
    const params = { page: 1, limit: 10 }
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    renderHook(() => useFeedVideos(params), {
      wrapper: createWrapper(queryClient),
    })
    renderHook(() => useInfiniteFeedVideos(params), {
      wrapper: createWrapper(queryClient),
    })

    await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(2))

    expect(
      queryClient.getQueryCache().find({ queryKey: queryKeys.videos.list(params) }),
    ).toBeDefined()
    expect(
      queryClient.getQueryCache().find({ queryKey: queryKeys.videos.infiniteList({ limit: 10 }) }),
    ).toBeDefined()
  })
})
