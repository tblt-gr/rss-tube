import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { queryKeys } from '@/lib/query-keys'
import { useRemoveVideoFromPlaylist } from './playlists'

const mocks = vi.hoisted(() => ({
  delete: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  api: {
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
