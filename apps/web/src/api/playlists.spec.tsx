import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { queryKeys } from '@/lib/query-keys'
import { QUERY_STALE_TIMES } from '@/lib/query-cache'
import {
  useAddVideoToPlaylist,
  useDeletePlaylist,
  usePlaylists,
  usePlaylistsPaginated,
  useRemoveVideoFromPlaylist,
  useReorderPlaylistVideos,
  useUpdatePlaylist,
} from './playlists'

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

describe('useRemoveVideoFromPlaylist', () => {
  beforeEach(() => {
    mocks.get.mockReset()
    mocks.post.mockReset()
    mocks.patch.mockReset()
    mocks.delete.mockReset()
  })

  it('removes the deleted video from playlist detail cache', async () => {
    mocks.delete.mockResolvedValue(undefined)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    queryClient.setQueryData(queryKeys.playlists.detail('test-playlist'), {
      id: 1,
      slug: 'test-playlist',
      name: 'Test Playlist',
      type: 'DEFAULT',
      thumbnailUrl: null,
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
      videoCount: 2,
      videos: [
        { videoId: 10, video: { id: 10 } },
        { videoId: 20, video: { id: 20 } },
      ],
    })

    const { result } = renderHook(() => useRemoveVideoFromPlaylist(), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate({ playlistSlug: 'test-playlist', videoId: 10 })

    await waitFor(() =>
      expect(mocks.delete).toHaveBeenCalledWith('/playlists/test-playlist/videos/10'),
    )
    expect(
      queryClient.getQueryData<{ videoCount: number; videos: Array<{ videoId: number }> }>(
        queryKeys.playlists.detail('test-playlist'),
      ),
    ).toMatchObject({
      videoCount: 1,
      videos: [{ videoId: 20 }],
    })
  })
})

describe('useReorderPlaylistVideos', () => {
  beforeEach(() => {
    mocks.get.mockReset()
    mocks.post.mockReset()
    mocks.patch.mockReset()
    mocks.delete.mockReset()
  })

  it('updates the playlist detail cache optimistically', async () => {
    mocks.patch.mockResolvedValue(undefined)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    queryClient.setQueryData(queryKeys.playlists.detail('test-playlist'), {
      id: 1,
      slug: 'test-playlist',
      name: 'Test Playlist',
      type: 'DEFAULT',
      thumbnailUrl: null,
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
      videoCount: 3,
      videos: [
        {
          id: 1,
          playlistId: 1,
          videoId: 100,
          position: 2,
          addedAt: '2024-01-01T00:00:00.000Z',
          video: { id: 100 },
        },
        {
          id: 2,
          playlistId: 1,
          videoId: 200,
          position: 1,
          addedAt: '2024-01-01T00:00:00.000Z',
          video: { id: 200 },
        },
        {
          id: 3,
          playlistId: 1,
          videoId: 300,
          position: 0,
          addedAt: '2024-01-01T00:00:00.000Z',
          video: { id: 300 },
        },
      ],
    })

    const { result } = renderHook(() => useReorderPlaylistVideos(), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate({ playlistSlug: 'test-playlist', videoIds: [200, 300, 100] })

    await waitFor(() =>
      expect(mocks.patch).toHaveBeenCalledWith('/playlists/test-playlist/videos/reorder', {
        videoIds: [200, 300, 100],
      }),
    )

    expect(
      queryClient.getQueryData<{
        videos: Array<{ videoId: number; position: number }>
      }>(queryKeys.playlists.detail('test-playlist')),
    ).toMatchObject({
      videos: [
        { videoId: 100, position: 2 },
        { videoId: 300, position: 1 },
        { videoId: 200, position: 0 },
      ],
    })
  })

  it('rolls back the playlist detail cache when the reorder fails', async () => {
    mocks.patch.mockRejectedValue(new Error('boom'))
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const initialPlaylist = {
      id: 1,
      slug: 'test-playlist',
      name: 'Test Playlist',
      type: 'DEFAULT',
      thumbnailUrl: null,
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
      videoCount: 3,
      videos: [
        {
          id: 1,
          playlistId: 1,
          videoId: 100,
          position: 2,
          addedAt: '2024-01-01T00:00:00.000Z',
          video: { id: 100 },
        },
        {
          id: 2,
          playlistId: 1,
          videoId: 200,
          position: 1,
          addedAt: '2024-01-01T00:00:00.000Z',
          video: { id: 200 },
        },
        {
          id: 3,
          playlistId: 1,
          videoId: 300,
          position: 0,
          addedAt: '2024-01-01T00:00:00.000Z',
          video: { id: 300 },
        },
      ],
    }
    queryClient.setQueryData(queryKeys.playlists.detail('test-playlist'), initialPlaylist)

    const { result } = renderHook(() => useReorderPlaylistVideos(), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate({ playlistSlug: 'test-playlist', videoIds: [200, 300, 100] })

    await waitFor(() =>
      expect(queryClient.getQueryData(queryKeys.playlists.detail('test-playlist'))).toEqual(
        initialPlaylist,
      ),
    )
  })
})

describe('playlist query cache policy', () => {
  beforeEach(() => {
    mocks.get.mockReset()
    mocks.post.mockReset()
    mocks.patch.mockReset()
    mocks.delete.mockReset()
  })

  it('keeps playlist list data fresh longer than the feed default', async () => {
    mocks.get.mockResolvedValue([])
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })

    renderHook(() => usePlaylists(), {
      wrapper: createWrapper(queryClient),
    })

    await waitFor(() => expect(mocks.get).toHaveBeenCalledWith('/playlists'))

    const playlistListQuery = queryClient.getQueryCache().find({
      queryKey: queryKeys.playlists.list(),
    }) as { options: { staleTime?: number } } | undefined

    expect(playlistListQuery?.options.staleTime).toBe(QUERY_STALE_TIMES.stableResource)
  })

  it('loads paginated playlists through an infinite query', async () => {
    mocks.get.mockResolvedValue({
      playlists: [],
      page: 1,
      totalPages: 1,
      total: 0,
    })
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })

    const { result } = renderHook(() => usePlaylistsPaginated(), {
      wrapper: createWrapper(queryClient),
    })

    await waitFor(() => expect(mocks.get).toHaveBeenCalledWith('/playlists?page=1&limit=30'))

    expect(result.current.playlists).toEqual([])
  })

  it('passes paginated playlist search and sort parameters to the API', async () => {
    mocks.get.mockResolvedValue({
      playlists: [],
      page: 1,
      totalPages: 1,
      total: 0,
    })
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })

    renderHook(
      () => usePlaylistsPaginated({ q: 'later match', sort: 'az', systemTypes: ['LIKES'] }),
      {
        wrapper: createWrapper(queryClient),
      },
    )

    await waitFor(() =>
      expect(mocks.get).toHaveBeenCalledWith(
        '/playlists?page=1&limit=30&q=later+match&sort=az&systemTypes=LIKES',
      ),
    )
  })

  it('omits system playlist types when there are no localized matches', async () => {
    mocks.get.mockResolvedValue({
      playlists: [],
      page: 1,
      totalPages: 1,
      total: 0,
    })
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })

    renderHook(() => usePlaylistsPaginated({ q: 'custom' }), {
      wrapper: createWrapper(queryClient),
    })

    await waitFor(() =>
      expect(mocks.get).toHaveBeenCalledWith('/playlists?page=1&limit=30&q=custom'),
    )
  })

  it('invalidates only playlist list, changed detail, and video membership after adding a video', async () => {
    mocks.post.mockResolvedValue({
      playlistItem: { videoId: 10 },
      video: { id: 10 },
    })
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useAddVideoToPlaylist(), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate({ playlistSlug: 'test-playlist', videoId: 10 })

    await waitFor(() =>
      expect(mocks.post).toHaveBeenCalledWith('/playlists/test-playlist/videos', { videoId: 10 }),
    )

    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.playlists.list() })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.playlists.detailPrefix('test-playlist'),
    })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.playlists.containingVideo(10),
    })
    expect(invalidateQueries).not.toHaveBeenCalledWith({ queryKey: queryKeys.playlists.all })
  })

  it('invalidates per-video membership caches after renaming a playlist', async () => {
    mocks.patch.mockResolvedValue({
      id: 1,
      slug: 'renamed-playlist',
      name: 'Renamed playlist',
      type: 'DEFAULT',
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
    })
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useUpdatePlaylist(), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate({ slug: 'old-playlist', name: 'Renamed playlist' })

    await waitFor(() =>
      expect(mocks.patch).toHaveBeenCalledWith('/playlists/old-playlist', {
        name: 'Renamed playlist',
      }),
    )

    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.playlists.containingVideoAll(),
    })
  })

  it('invalidates per-video membership caches after deleting a playlist', async () => {
    mocks.delete.mockResolvedValue(undefined)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useDeletePlaylist(), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate('old-playlist')

    await waitFor(() => expect(mocks.delete).toHaveBeenCalledWith('/playlists/old-playlist'))

    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.playlists.containingVideoAll(),
    })
  })
})
