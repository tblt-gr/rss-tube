import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { queryKeys } from '@/lib/query-keys'
import { useCreateChannel, useDeleteChannel, useRefreshChannelMetadata } from './channels'

const mocks = vi.hoisted(() => ({
  delete: vi.fn(),
  patch: vi.fn(),
  post: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  api: {
    delete: mocks.delete,
    patch: mocks.patch,
    post: mocks.post,
  },
}))

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
}

describe('channel query invalidation', () => {
  beforeEach(() => {
    mocks.delete.mockReset()
    mocks.patch.mockReset()
    mocks.post.mockReset()
  })

  it('invalidates feed and youtube id caches after creating a channel', async () => {
    mocks.post.mockResolvedValue({
      id: 42,
      name: 'New Channel',
      rssUrl: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCnew',
      avatarUrl: null,
      categoryId: null,
      muted: false,
      filterShorts: false,
      filterLive: false,
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
      youtubeChannelId: 'UCnew',
    })
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useCreateChannel(), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate({
      rssUrl: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCnew',
    })

    await waitFor(() =>
      expect(mocks.post).toHaveBeenCalledWith('/channels', {
        rssUrl: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCnew',
      }),
    )

    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.channels.list() })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.channels.byYoutubeIdAll(),
    })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.channels.byYoutubeId('UCnew'),
    })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.videos.all })
  })

  it('removes alternate youtube id lookup caches after deleting a channel', async () => {
    mocks.delete.mockResolvedValue(undefined)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const removeQueries = vi.spyOn(queryClient, 'removeQueries')

    const { result } = renderHook(() => useDeleteChannel(), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate(42)

    await waitFor(() => expect(mocks.delete).toHaveBeenCalledWith('/channels/42'))

    expect(removeQueries).toHaveBeenCalledWith({ queryKey: queryKeys.channels.byYoutubeIdAll() })
  })

  it('invalidates channel caches after refreshing metadata', async () => {
    mocks.post.mockResolvedValue({
      id: 42,
      name: 'Fresh Channel',
      rssUrl: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCfresh',
      avatarUrl: 'https://yt3.ggpht.com/fresh.jpg',
      categoryId: null,
      muted: false,
      filterShorts: false,
      filterLive: false,
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-02T00:00:00.000Z',
      youtubeChannelId: 'UCfresh',
    })
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useRefreshChannelMetadata(), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate(42)

    await waitFor(() =>
      expect(mocks.post).toHaveBeenCalledWith('/channels/42/refresh-metadata', {}),
    )

    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.channels.list() })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.channels.detail(42),
    })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.channels.byYoutubeIdAll(),
    })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.channels.byYoutubeId('UCfresh'),
    })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.videos.all })
  })
})
