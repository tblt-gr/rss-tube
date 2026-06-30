import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { queryKeys } from '@/lib/query-keys'
import { useFeedVideos, useInfiniteFeedVideos } from '@/api/feed'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  api: {
    get: mocks.get,
    patch: vi.fn(),
  },
}))

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
}

describe('feed queries', () => {
  beforeEach(() => {
    mocks.get.mockReset()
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

    expect(queryClient.getQueryCache().find({ queryKey: queryKeys.videos.list(params) })).toBeDefined()
    expect(
      queryClient.getQueryCache().find({ queryKey: queryKeys.videos.infiniteList({ limit: 10 }) }),
    ).toBeDefined()
  })
})
