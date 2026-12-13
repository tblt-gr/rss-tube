import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { queryKeys } from '@/lib/query-keys'
import {
  useChannelsPaginated,
  useCreateChannel,
  useDeleteChannel,
  useRefreshChannelMetadata,
  useResolveChannel,
} from '@/api/channels'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  delete: vi.fn(),
  patch: vi.fn(),
  post: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  api: {
    get: mocks.get,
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
    mocks.get.mockReset()
    mocks.patch.mockReset()
    mocks.post.mockReset()
  })

  it('loads paginated channels through a distinct infinite query', async () => {
    mocks.get.mockResolvedValue({
      channels: [],
      page: 1,
      totalPages: 1,
      total: 0,
    })
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })

    const { result } = renderHook(() => useChannelsPaginated(), {
      wrapper: createWrapper(queryClient),
    })

    await waitFor(() => expect(mocks.get).toHaveBeenCalledWith('/channels?page=1&limit=15'))

    const paginatedQuery = queryClient.getQueryCache().find({
      queryKey: queryKeys.channels.paginated(),
    })

    expect(paginatedQuery).toBeDefined()
    expect(result.current.channels).toEqual([])
  })

  it('includes search param in query when provided', async () => {
    mocks.get.mockResolvedValue({
      channels: [],
      page: 1,
      totalPages: 1,
      total: 0,
    })
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })

    renderHook(() => useChannelsPaginated(undefined, 'rick'), {
      wrapper: createWrapper(queryClient),
    })

    await waitFor(() =>
      expect(mocks.get).toHaveBeenCalledWith('/channels?page=1&limit=15&search=rick'),
    )

    const paginatedQuery = queryClient.getQueryCache().find({
      queryKey: queryKeys.channels.paginated('rick'),
    })

    expect(paginatedQuery).toBeDefined()
  })

  it('invalidates dependent channel, category and feed caches after creating a channel', async () => {
    mocks.post.mockResolvedValue({
      id: 42,
      name: 'New Channel',
      avatarUrl: null,
      categoryIds: [],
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
      input: 'UCnew',
      categoryIds: [],
    })

    await waitFor(() =>
      expect(mocks.post).toHaveBeenCalledWith('/channels', {
        input: 'UCnew',
        categoryIds: [],
      }),
    )

    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.channels.all })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.categories.list() })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.videos.all })
  })

  it('removes alternate youtube id lookup caches after deleting a channel', async () => {
    mocks.delete.mockResolvedValue(undefined)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const removeQueries = vi.spyOn(queryClient, 'removeQueries')
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useDeleteChannel(), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate({ id: 42, keepVideosInFeed: true })

    await waitFor(() =>
      expect(mocks.delete).toHaveBeenCalledWith('/channels/42', { keepVideosInFeed: true }),
    )

    expect(removeQueries).toHaveBeenCalledWith({ queryKey: queryKeys.channels.byYoutubeIdAll() })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.channels.all })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.categories.list() })
  })

  it('invalidates channel caches after refreshing metadata', async () => {
    mocks.post.mockResolvedValue({
      id: 42,
      name: 'Fresh Channel',
      avatarUrl: 'https://yt3.ggpht.com/fresh.jpg',
      categoryIds: [],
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

    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.channels.all })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.channels.detail(42) })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.categories.list() })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.videos.all })
  })

  it('resolves a channel link through the encoded query parameter', async () => {
    const resolved = { youtubeChannelId: 'UCabc', name: 'Some Channel' }
    mocks.get.mockResolvedValue(resolved)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })

    const { result } = renderHook(() => useResolveChannel(), {
      wrapper: createWrapper(queryClient),
    })

    await expect(result.current.mutateAsync('https://www.youtube.com/@handle')).resolves.toEqual(
      resolved,
    )
    expect(mocks.get).toHaveBeenCalledWith(
      '/channels/resolve?input=https%3A%2F%2Fwww.youtube.com%2F%40handle',
    )
  })
})
