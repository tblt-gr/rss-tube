import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { queryKeys } from '@/lib/query-keys'
import {
  useCreateChannelFilter,
  useDeleteChannelFilter,
  useUpdateChannelFilter,
} from './channel-filters'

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

describe('channel filter query invalidation', () => {
  beforeEach(() => {
    mocks.delete.mockReset()
    mocks.patch.mockReset()
    mocks.post.mockReset()
  })

  it('invalidates the paginated channel index after creating a channel filter', async () => {
    mocks.post.mockResolvedValue({
      id: 7,
      channelId: 42,
      field: 'TITLE',
      mode: 'BLACKLIST',
      expressions: ['ads'],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    })
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useCreateChannelFilter(42), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate({
      field: 'TITLE',
      mode: 'BLACKLIST',
      expressions: ['ads'],
    })

    await waitFor(() =>
      expect(mocks.post).toHaveBeenCalledWith('/channels/42/filters', {
        field: 'TITLE',
        mode: 'BLACKLIST',
        expressions: ['ads'],
      }),
    )

    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.channels.filters(42),
    })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.channels.paginated(),
    })
  })

  it('invalidates the paginated channel index after updating a channel filter', async () => {
    mocks.patch.mockResolvedValue({
      id: 7,
      channelId: 42,
      field: 'DESCRIPTION',
      mode: 'WHITELIST',
      expressions: ['tutorial'],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    })
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useUpdateChannelFilter(42), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate({
      filterId: 7,
      dto: {
        field: 'DESCRIPTION',
        mode: 'WHITELIST',
        expressions: ['tutorial'],
      },
    })

    await waitFor(() =>
      expect(mocks.patch).toHaveBeenCalledWith('/channels/42/filters/7', {
        field: 'DESCRIPTION',
        mode: 'WHITELIST',
        expressions: ['tutorial'],
      }),
    )

    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.channels.filters(42),
    })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.channels.paginated(),
    })
  })

  it('invalidates the paginated channel index after deleting a channel filter', async () => {
    mocks.delete.mockResolvedValue(undefined)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useDeleteChannelFilter(42), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate(7)

    await waitFor(() => expect(mocks.delete).toHaveBeenCalledWith('/channels/42/filters/7'))

    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.channels.filters(42),
    })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.channels.paginated(),
    })
  })
})
