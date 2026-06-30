import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, act, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  useHistory,
  useClearHistory,
  useCloseWatchSession,
  useOpenWatchSession,
  useRemoveFromHistory,
} from '@/api/history'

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

vi.mock('@/lib/query-keys', () => ({
  queryKeys: {
    history: {
      all: ['history'],
      paginated: (params?: Record<string, unknown>) =>
        params === undefined ? ['history', 'paginated'] : ['history', 'paginated', params],
    },
  },
}))

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
}

describe('history queries', () => {
  beforeEach(() => {
    mocks.get.mockReset()
    mocks.post.mockReset()
    mocks.patch.mockReset()
    mocks.delete.mockReset()
  })

  it('useHistory calls GET /history with correct parameters', async () => {
    mocks.get.mockResolvedValue({
      items: [],
      page: 1,
      totalPages: 1,
      total: 0,
    })
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    renderHook(() => useHistory({ q: 'test video', period: 'week' }), {
      wrapper: createWrapper(queryClient),
    })

    await waitFor(() =>
      expect(mocks.get).toHaveBeenCalledWith(expect.stringContaining('/history?')),
    )

    const url = mocks.get.mock.calls[0][0] as string
    expect(url).toContain('q=test+video')
    expect(url).toContain('period=week')
  })

  it('useRemoveFromHistory invalidates queryKeys.history.paginated() on success', async () => {
    mocks.delete.mockResolvedValue(undefined)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useRemoveFromHistory(), {
      wrapper: createWrapper(queryClient),
    })

    await act(async () => {
      await result.current.mutateAsync(42)
    })

    expect(mocks.delete).toHaveBeenCalledWith('/history/videos/42')
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['history', 'paginated'],
    })
  })

  it('useOpenWatchSession invalidates queryKeys.history.paginated() on success', async () => {
    mocks.post.mockResolvedValue({ id: 7, videoId: 42, startedAt: new Date().toISOString() })
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useOpenWatchSession(), {
      wrapper: createWrapper(queryClient),
    })

    await act(async () => {
      await result.current.mutateAsync({ videoId: 42 })
    })

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['history', 'paginated'],
    })
  })

  it('useCloseWatchSession invalidates queryKeys.history.paginated() on success', async () => {
    mocks.patch.mockResolvedValue(undefined)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useCloseWatchSession(), {
      wrapper: createWrapper(queryClient),
    })

    await act(async () => {
      await result.current.mutateAsync({ sessionId: 7, position: 10, watchedDuration: 5 })
    })

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['history', 'paginated'],
    })
  })

  it('useClearHistory invalidates queryKeys.history.paginated() on success', async () => {
    mocks.delete.mockResolvedValue(undefined)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useClearHistory(), {
      wrapper: createWrapper(queryClient),
    })

    await act(async () => {
      await result.current.mutateAsync()
    })

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['history', 'paginated'],
    })
  })
})
