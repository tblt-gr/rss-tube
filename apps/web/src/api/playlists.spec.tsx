import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { queryKeys } from '@/lib/query-keys'
import { QUERY_STALE_TIMES } from '@/lib/query-cache'
import { ApiError } from '@/lib/api'
import {
  useAddAllVideosToPlaylist,
  useAddVideoToPlaylist,
  useDeletePlaylist,
  usePlaylists,
  usePlaylistsPaginated,
  useRemoveVideoFromPlaylist,
  useReorderPlaylistVideos,
  useUpdatePlaylist,
} from '@/api/playlists'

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
  ApiError: class ApiError extends Error {
    constructor(
      message: string,
      public readonly status: number,
      public readonly code: string | null = null,
    ) {
      super(message)
      this.name = 'ApiError'
    }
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

  it('calls the delete endpoint and invalidates playlist caches', async () => {
    mocks.delete.mockResolvedValue(undefined)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useRemoveVideoFromPlaylist(), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate({ playlistSlug: 'test-playlist', videoId: 10 })

    await waitFor(() =>
      expect(mocks.delete).toHaveBeenCalledWith('/playlists/test-playlist/videos/10'),
    )
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.playlists.list() })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.playlists.detailPrefix('test-playlist'),
    })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.playlists.containingVideo(10),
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

  it('calls the reorder endpoint and invalidates playlist detail caches', async () => {
    mocks.patch.mockResolvedValue(undefined)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useReorderPlaylistVideos(), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate({ playlistSlug: 'test-playlist', videoIds: [200, 300, 100] })

    await waitFor(() =>
      expect(mocks.patch).toHaveBeenCalledWith('/playlists/test-playlist/videos/reorder', {
        videoIds: [200, 300, 100],
      }),
    )

    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.playlists.detailPrefix('test-playlist'),
    })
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

    await waitFor(() => expect(mocks.get).toHaveBeenCalledWith('/playlists?page=1&limit=15'))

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
        '/playlists?page=1&limit=15&q=later+match&sort=az&systemTypes=LIKES',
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
      expect(mocks.get).toHaveBeenCalledWith('/playlists?page=1&limit=15&q=custom'),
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

describe('useAddAllVideosToPlaylist', () => {
  beforeEach(() => {
    mocks.get.mockReset()
    mocks.post.mockReset()
    mocks.patch.mockReset()
    mocks.delete.mockReset()
  })

  it('posts every source video to the target and invalidates caches once', async () => {
    mocks.get.mockResolvedValue({
      videos: [{ video: { id: 1 } }, { video: { id: 2 } }],
    })
    mocks.post.mockResolvedValue(undefined)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useAddAllVideosToPlaylist(), {
      wrapper: createWrapper(queryClient),
    })

    const added = await result.current.mutateAsync({ sourceSlug: 'source', targetSlug: 'target' })

    expect(added).toEqual({ added: 2 })
    expect(mocks.post).toHaveBeenCalledTimes(2)
    expect(mocks.post).toHaveBeenNthCalledWith(1, '/playlists/target/videos', { videoId: 2 })
    expect(mocks.post).toHaveBeenNthCalledWith(2, '/playlists/target/videos', { videoId: 1 })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.playlists.list() })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.playlists.detailPrefix('target'),
    })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.playlists.containingVideoAll(),
    })
  })

  it('skips duplicate videos without failing and counts only the added ones', async () => {
    mocks.get.mockResolvedValue({
      videos: [{ video: { id: 1 } }, { video: { id: 2 } }],
    })
    mocks.post
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new ApiError('duplicate', 409, 'PLAYLIST_DUPLICATE_VIDEO'))
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })

    const { result } = renderHook(() => useAddAllVideosToPlaylist(), {
      wrapper: createWrapper(queryClient),
    })

    const added = await result.current.mutateAsync({ sourceSlug: 'source', targetSlug: 'target' })

    expect(added).toEqual({ added: 1 })
  })

  it('rethrows non-duplicate errors but still invalidates caches', async () => {
    mocks.get.mockResolvedValue({
      videos: [{ video: { id: 1 } }],
    })
    mocks.post.mockRejectedValue(new ApiError('boom', 500, 'UNKNOWN'))
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useAddAllVideosToPlaylist(), {
      wrapper: createWrapper(queryClient),
    })

    await expect(
      result.current.mutateAsync({ sourceSlug: 'source', targetSlug: 'target' }),
    ).rejects.toThrow('boom')

    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.playlists.detailPrefix('target'),
    })
  })
})
