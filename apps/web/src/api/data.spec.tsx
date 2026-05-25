import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useChannels } from '@/api/channels'
import { usePlaylists } from '@/api/playlists'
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
    const resetQueries = vi.spyOn(queryClient, 'resetQueries')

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

    await waitFor(() =>
      expect(mocks.post).toHaveBeenCalledWith('/data/import-all', expect.any(Object)),
    )

    expect(resetQueries).toHaveBeenCalledWith({ queryKey: queryKeys.channels.all })
    expect(resetQueries).toHaveBeenCalledWith({ queryKey: queryKeys.playlists.all })
    expect(resetQueries).toHaveBeenCalledWith({ queryKey: queryKeys.videos.all })
    expect(resetQueries).toHaveBeenCalledWith({ queryKey: queryKeys.settings.all })
    expect(playerCloseMock).toHaveBeenCalledTimes(1)
    expect(searchResetMock).toHaveBeenCalledTimes(1)
  })

  it('purges cached application data after resetting all data', async () => {
    mocks.post.mockResolvedValue(undefined)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const resetQueries = vi.spyOn(queryClient, 'resetQueries')

    const { result } = renderHook(() => useResetAll(), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate()

    await waitFor(() => expect(mocks.post).toHaveBeenCalledWith('/data/reset-all', {}))

    expect(resetQueries).toHaveBeenCalledWith({ queryKey: queryKeys.markers.all })
    expect(resetQueries).toHaveBeenCalledWith({ queryKey: queryKeys.globalFilters.all })
    expect(playerCloseMock).toHaveBeenCalledTimes(1)
    expect(searchResetMock).toHaveBeenCalledTimes(1)
  })

  it('refreshes active channel and playlist queries after importing all data', async () => {
    mocks.post.mockResolvedValue(undefined)

    let importCompleted = false
    mocks.get.mockImplementation((url: string) => {
      if (url === '/channels') {
        return Promise.resolve(
          importCompleted
            ? [
                {
                  id: 2,
                  name: 'Imported Channel',
                  avatarUrl: null,
                  categoryId: null,
                  muted: false,
                  filterShorts: false,
                  filterLive: false,
                  createdAt: '2024-01-01T00:00:00.000Z',
                  updatedAt: '2024-01-01T00:00:00.000Z',
                  youtubeChannelId: 'UCimported',
                  filterPreviews: [],
                },
              ]
            : [
                {
                  id: 1,
                  name: 'Existing Channel',
                  avatarUrl: null,
                  categoryId: null,
                  muted: false,
                  filterShorts: false,
                  filterLive: false,
                  createdAt: '2024-01-01T00:00:00.000Z',
                  updatedAt: '2024-01-01T00:00:00.000Z',
                  youtubeChannelId: 'UCexisting',
                  filterPreviews: [],
                },
              ],
        )
      }

      if (url === '/playlists') {
        return Promise.resolve(
          importCompleted
            ? [
                {
                  id: 2,
                  name: 'Imported Playlist',
                  slug: 'imported-playlist',
                  type: 'DEFAULT',
                  createdAt: '2024-01-01T00:00:00.000Z',
                  updatedAt: '2024-01-01T00:00:00.000Z',
                },
              ]
            : [
                {
                  id: 1,
                  name: 'Existing Playlist',
                  slug: 'existing-playlist',
                  type: 'DEFAULT',
                  createdAt: '2024-01-01T00:00:00.000Z',
                  updatedAt: '2024-01-01T00:00:00.000Z',
                },
              ],
        )
      }

      return Promise.resolve([])
    })

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const wrapper = createWrapper(queryClient)

    const channelsHook = renderHook(() => useChannels(), { wrapper })
    const playlistsHook = renderHook(() => usePlaylists(), { wrapper })
    const importHook = renderHook(() => useImportAll(), { wrapper })

    await waitFor(() =>
      expect(channelsHook.result.current.data?.[0]?.name).toBe('Existing Channel'),
    )
    await waitFor(() =>
      expect(playlistsHook.result.current.data?.[0]?.name).toBe('Existing Playlist'),
    )

    importCompleted = true
    importHook.result.current.mutate({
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

    await waitFor(() =>
      expect(channelsHook.result.current.data?.[0]?.name).toBe('Imported Channel'),
    )
    await waitFor(() =>
      expect(playlistsHook.result.current.data?.[0]?.name).toBe('Imported Playlist'),
    )
  })
})
