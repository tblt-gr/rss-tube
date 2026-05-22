import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Playlist } from '@shared/schemas/playlist.schema'
import { PlaylistsMosaicView } from './PlaylistsMosaicView'

const mockPlaylists: Playlist[] = [
  {
    id: 1,
    name: 'Test Playlist',
    slug: 'test-playlist',
    type: 'DEFAULT',
    thumbnailUrl: null,
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
    videoCount: 3,
  },
]

let capturedSort: string | undefined = undefined

vi.mock('@/api/playlists', () => ({
  usePlaylistsPaginated: (params: { sort?: string }) => {
    capturedSort = params.sort
    return {
      playlists: mockPlaylists,
      isLoading: false,
      error: null,
      fetchNextPage: vi.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
    }
  },
  usePrefetchPlaylist: () => vi.fn(),
}))

vi.mock('@/components/ui/playlist-mosaic-card/PlaylistMosaicCard', () => ({
  PlaylistMosaicCard: ({ playlist }: { playlist: Playlist }) => <article>{playlist.name}</article>,
}))

describe('PlaylistsMosaicView — Sort', () => {
  beforeEach(() => {
    capturedSort = undefined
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
})
