import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { queryKeys } from '@/lib/query-keys'
import { useReorderCategories, useSetCategoryChannels } from '@/api/categories'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  api: {
    get: mocks.get,
    post: mocks.post,
    patch: mocks.patch,
    delete: mocks.delete,
  },
}))

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
}

describe('useReorderCategories', () => {
  beforeEach(() => {
    mocks.get.mockReset()
    mocks.post.mockReset()
    mocks.patch.mockReset()
    mocks.delete.mockReset()
  })

  it('updates the categories cache optimistically', async () => {
    mocks.patch.mockResolvedValue(undefined)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    queryClient.setQueryData(queryKeys.categories.list(), [
      { id: 1, name: 'Alpha', position: 0, muted: false, channelCount: 2, videoCount: 3 },
      { id: 2, name: 'Beta', position: 1, muted: false, channelCount: 1, videoCount: 2 },
      { id: 3, name: 'Gamma', position: 2, muted: false, channelCount: 4, videoCount: 1 },
    ])

    const { result } = renderHook(() => useReorderCategories(), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate({ orderedIds: [2, 1, 3] })

    await waitFor(() =>
      expect(mocks.patch).toHaveBeenCalledWith('/categories/reorder', { orderedIds: [2, 1, 3] }),
    )

    expect(queryClient.getQueryData(queryKeys.categories.list())).toMatchObject([
      { id: 2, position: 0 },
      { id: 1, position: 1 },
      { id: 3, position: 2 },
    ])
  })

  it('rolls back the categories cache when the reorder fails', async () => {
    mocks.patch.mockRejectedValue(new Error('boom'))
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const initialCategories = [
      { id: 1, name: 'Alpha', position: 0, muted: false, channelCount: 2, videoCount: 3 },
      { id: 2, name: 'Beta', position: 1, muted: false, channelCount: 1, videoCount: 2 },
      { id: 3, name: 'Gamma', position: 2, muted: false, channelCount: 4, videoCount: 1 },
    ]
    queryClient.setQueryData(queryKeys.categories.list(), initialCategories)

    const { result } = renderHook(() => useReorderCategories(), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate({ orderedIds: [2, 1, 3] })

    await waitFor(() =>
      expect(queryClient.getQueryData(queryKeys.categories.list())).toEqual(initialCategories),
    )
  })
})

describe('useSetCategoryChannels', () => {
  beforeEach(() => {
    mocks.get.mockReset()
    mocks.post.mockReset()
    mocks.patch.mockReset()
    mocks.delete.mockReset()
  })

  it('invalidates the paginated channel list after changing category membership', async () => {
    mocks.patch.mockResolvedValue(undefined)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useSetCategoryChannels(), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate({ id: 10, channelIds: [1, 2] })

    await waitFor(() =>
      expect(mocks.patch).toHaveBeenCalledWith('/categories/10/channels', { channelIds: [1, 2] }),
    )

    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.channels.all })
  })
})
