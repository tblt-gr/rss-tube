import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { queryKeys } from '@/lib/query-keys'
import { useImportAll, useResetAll } from './data'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
}))

const playerCloseMock = vi.hoisted(() => vi.fn())
const searchResetMock = vi.hoisted(() => vi.fn())

vi.mock('@/lib/api', () => ({
  api: {
    get: mocks.get,
    post: mocks.post,
  },
}))

vi.mock('@/stores/player-store', () => ({
  usePlayerStore: {
    getState: () => ({ close: playerCloseMock }),
  },
}))

vi.mock('@/stores/search-store', () => ({
  useSearchStore: {
    getState: () => ({ reset: searchResetMock }),
  },
}))

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
}

describe('data cache refresh', () => {
  beforeEach(() => {
    mocks.get.mockReset()
    mocks.post.mockReset()
    playerCloseMock.mockReset()
    searchResetMock.mockReset()
  })

  it('purges cached application data after importing all data', async () => {
    mocks.post.mockResolvedValue(undefined)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const removeQueries = vi.spyOn(queryClient, 'removeQueries')
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useImportAll(), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate({
      version: '1',
      exportedAt: '2026-05-25T12:00:00.000Z',
      settings: {
        refreshIntervalMinutes: 15,
        feedPeriodDays: 30,
        feedColumns: 4,
        defaultPlaybackSpeed: 1,
        hideNoDescriptionGlobal: false,
        autoDeleteEnabled: false,
        hideWatchedGlobal: false,
      },
      categories: [],
      channels: [],
      globalFilters: [],
      playlists: [],
      videos: [],
      markers: [],
    })

    await waitFor(() => expect(mocks.post).toHaveBeenCalledWith('/data/import-all', expect.any(Object)))

    expect(removeQueries).toHaveBeenCalledWith({ queryKey: queryKeys.channels.all })
    expect(removeQueries).toHaveBeenCalledWith({ queryKey: queryKeys.playlists.all })
    expect(removeQueries).toHaveBeenCalledWith({ queryKey: queryKeys.videos.all })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.settings.all })
    expect(playerCloseMock).toHaveBeenCalledTimes(1)
    expect(searchResetMock).toHaveBeenCalledTimes(1)
  })

  it('purges cached application data after resetting all data', async () => {
    mocks.post.mockResolvedValue(undefined)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const removeQueries = vi.spyOn(queryClient, 'removeQueries')

    const { result } = renderHook(() => useResetAll(), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate()

    await waitFor(() => expect(mocks.post).toHaveBeenCalledWith('/data/reset-all', {}))

    expect(removeQueries).toHaveBeenCalledWith({ queryKey: queryKeys.markers.all })
    expect(removeQueries).toHaveBeenCalledWith({ queryKey: queryKeys.globalFilters.all })
    expect(playerCloseMock).toHaveBeenCalledTimes(1)
    expect(searchResetMock).toHaveBeenCalledTimes(1)
  })
})
