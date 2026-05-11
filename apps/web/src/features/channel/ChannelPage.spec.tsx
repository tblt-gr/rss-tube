import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Channel } from '@shared/schemas/channel.schema'
import { ChannelPage } from './ChannelPage'
import { useChannelByYoutubeId, useRefreshChannelMetadata } from '@/api/channels'
import { useFeedVideos } from '@/api/feed'

const mockPush = vi.fn()
const mockRefreshMetadata = vi.fn()

vi.mock('@/stores/player-store', () => ({
  usePlayerStore: (selector: (s: { play: () => void; addToQueue: () => void }) => unknown) =>
    selector({ play: vi.fn(), addToQueue: vi.fn() }),
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: typeof mockPush }) => unknown) =>
    selector({ push: mockPush }),
}))

vi.mock('@/api/channels', () => ({
  useChannelByYoutubeId: vi.fn(),
  useRefreshChannelMetadata: vi.fn(),
  useUpdateChannel: () => ({ mutate: vi.fn() }),
}))

vi.mock('@/api/feed', () => ({
  useFeedVideos: vi.fn(),
  useHideVideo: () => ({ mutate: vi.fn() }),
}))

vi.mock('@/api/playlists', () => ({
  usePlaylists: () => ({ data: [] }),
  useAddVideoToPlaylist: () => ({ mutate: vi.fn() }),
}))

vi.mock('@/api/settings', () => ({
  useSettings: () => ({ data: undefined }),
}))

const mockUseChannelByYoutubeId = vi.mocked(useChannelByYoutubeId)
const mockUseRefreshChannelMetadata = vi.mocked(useRefreshChannelMetadata)
const mockUseFeedVideos = vi.mocked(useFeedVideos)

function makeChannel(overrides: Partial<Channel> = {}): Channel {
  return {
    id: 42,
    name: 'Old Channel',
    rssUrl: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCfresh',
    avatarUrl: 'https://old.example/avatar.jpg',
    categoryId: null,
    muted: false,
    filterShorts: false,
    filterLive: false,
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
    youtubeChannelId: 'UCfresh',
    ...overrides,
  }
}

function renderChannelPage() {
  return render(
    <MemoryRouter
      initialEntries={['/channels/UCfresh']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route path="/channels/:id" element={<ChannelPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('ChannelPage', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockRefreshMetadata.mockReset()
    mockUseChannelByYoutubeId.mockReturnValue({
      data: makeChannel(),
    } as unknown as ReturnType<typeof useChannelByYoutubeId>)
    mockUseFeedVideos.mockReturnValue({
      data: { videos: [], page: 1, totalPages: 1, total: 0, limit: 30 },
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useFeedVideos>)
    mockUseRefreshChannelMetadata.mockReturnValue({
      mutate: mockRefreshMetadata,
      isPending: false,
    } as unknown as ReturnType<typeof useRefreshChannelMetadata>)
  })

  it('refreshes channel metadata from the channel actions menu', async () => {
    const user = userEvent.setup()
    renderChannelPage()

    await user.click(screen.getByRole('button', { name: 'channelPage.actions' }))
    await user.click(screen.getByRole('menuitem', { name: 'channelPage.refreshMetadataButton' }))

    expect(mockRefreshMetadata).toHaveBeenCalledWith(42, {
      onSuccess: expect.any(Function),
      onError: expect.any(Function),
    })

    const options = mockRefreshMetadata.mock.calls[0][1]
    options.onSuccess(makeChannel({ name: 'Fresh Channel' }))
    expect(mockPush).toHaveBeenCalledWith('channelPage.refreshMetadataSuccess')

    options.onError(new Error('refresh failed'))
    expect(mockPush).toHaveBeenCalledWith('channelPage.refreshMetadataError', 'error')
  })

  it('disables the refresh menu item while metadata is refreshing', async () => {
    const user = userEvent.setup()
    mockUseRefreshChannelMetadata.mockReturnValue({
      mutate: mockRefreshMetadata,
      isPending: true,
    } as unknown as ReturnType<typeof useRefreshChannelMetadata>)

    renderChannelPage()

    await user.click(screen.getByRole('button', { name: 'channelPage.actions' }))

    expect(
      screen.getByRole('menuitem', { name: 'channelPage.refreshMetadataLoading' }),
    ).toBeDisabled()
  })
})
