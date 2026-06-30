import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Playlist } from '@shared/schemas/playlist.schema'
import { PlaylistsMosaicView } from '@/features/playlists/PlaylistsMosaicView'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) =>
      (
        ({
          'playlist.watchLaterName': 'À regarder plus tard',
          'playlist.likesName': 'Vidéos',
        }) as Record<string, string>
      )[key] ?? key,
  }),
}))

function makePlaylist(overrides: Partial<Playlist>): Playlist {
  return {
    id: 1,
    name: 'Test Playlist',
    slug: 'test-playlist',
    type: 'DEFAULT',
    thumbnailUrl: null,
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
    videoCount: 3,
    ...overrides,
  }
}

let mockPlaylists: Playlist[] = [makePlaylist({})]
let mockPlaylistsLoading = false
let mockPlaylistsError: Error | null = null

let capturedSort: string | undefined = undefined

vi.mock('@/api/settings', () => ({
  useSettings: () => ({ data: undefined }),
}))

vi.mock('@/api/playlists', () => ({
  usePlaylistsPaginated: (params: { sort?: string }) => {
    capturedSort = params.sort
    return {
      playlists: mockPlaylists,
      isLoading: mockPlaylistsLoading,
      error: mockPlaylistsError,
      fetchNextPage: vi.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
    }
  },
  usePrefetchPlaylist: () => vi.fn(),
}))

vi.mock('@/features/playlists/playlist-mosaic-card/PlaylistMosaicCard', () => ({
  PlaylistMosaicCard: ({ playlist }: { playlist: Playlist }) => {
    const displayName =
      playlist.type === 'WATCH_LATER'
        ? 'À regarder plus tard'
        : playlist.type === 'LIKES'
          ? 'Vidéos'
          : playlist.name
    return <article>{displayName}</article>
  },
}))

describe('PlaylistsMosaicView — Sort', () => {
  beforeEach(() => {
    capturedSort = undefined
    mockPlaylists = [makePlaylist({})]
    mockPlaylistsLoading = false
    mockPlaylistsError = null
  })

  it('shows the selected sort option in the sort button', async () => {
    const user = userEvent.setup()
    render(<PlaylistsMosaicView />)

    const sortButton = screen.getByRole('button', { name: 'playlistsMosaicView.sortAriaLabel' })
    expect(sortButton).toHaveTextContent('playlistsMosaicView.sort.default')
    expect(capturedSort).toBe('default')

    await user.click(sortButton)
    await user.click(
      screen.getByRole('menuitemradio', { name: 'playlistsMosaicView.sort.recentlyAdded' }),
    )

    expect(sortButton).toHaveTextContent('playlistsMosaicView.sort.recentlyAdded')
    expect(capturedSort).toBe('recentlyAdded')
  })

  it('sorts visible playlist names alphabetically without accents or case sensitivity', async () => {
    const user = userEvent.setup()
    mockPlaylists = [
      makePlaylist({ id: 1, name: 'Liked Videos', slug: 'like', type: 'LIKES' }),
      makePlaylist({ id: 2, name: 'test', slug: 'test' }),
      makePlaylist({ id: 3, name: 'Watch Later', slug: 'wl', type: 'WATCH_LATER' }),
    ]
    render(<PlaylistsMosaicView />)

    await user.click(screen.getByRole('button', { name: 'playlistsMosaicView.sortAriaLabel' }))
    await user.click(screen.getByRole('menuitemradio', { name: 'playlistsMosaicView.sort.az' }))

    expect(screen.getAllByRole('article').map((item) => item.textContent)).toEqual([
      'À regarder plus tard',
      'test',
      'Vidéos',
    ])
  })

  it('keeps showing mosaic skeletons when playlists query errors', () => {
    mockPlaylists = []
    mockPlaylistsError = new Error('network error')

    render(<PlaylistsMosaicView />)

    expect(screen.getAllByTestId('playlist-mosaic-skeleton-card')).toHaveLength(10)
    expect(screen.queryByText('playlistsMosaicView.error')).not.toBeInTheDocument()
  })
})
