import { fireEvent, render, screen } from '@testing-library/react'
import { useLocation } from 'react-router-dom'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { Sidebar } from '@/components/layout/sidebar/Sidebar'
import { useChannels } from '@/api/channels'
import { usePlaylists } from '@/api/playlists'
import { useCategories } from '@/api/categories'
import type { Playlist } from '@shared/schemas/playlist.schema'

const mockPush = vi.fn()
const mockPrefetchPlaylist = vi.fn()

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: typeof mockPush }) => unknown) =>
    selector({ push: mockPush }),
}))

vi.mock('@/api/channels', () => ({
  useChannels: vi.fn(),
}))

vi.mock('@/api/playlists', () => ({
  usePlaylists: vi.fn(),
  usePrefetchPlaylist: () => mockPrefetchPlaylist,
}))

vi.mock('@/api/categories', () => ({
  useCategories: vi.fn(),
}))

const mockUseChannels = vi.mocked(useChannels)
const mockUsePlaylists = vi.mocked(usePlaylists)
const mockUseCategories = vi.mocked(useCategories)

function renderSidebar(activeCategoryId: number | null = null) {
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Sidebar
        isOpen
        activeCategoryId={activeCategoryId}
        onAddChannel={vi.fn()}
        onAddPlaylist={vi.fn()}
      />
    </MemoryRouter>,
  )
}

describe('Sidebar — error handling', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockPrefetchPlaylist.mockReset()
    mockUseChannels.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useChannels>)
    mockUsePlaylists.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof usePlaylists>)
    mockUseCategories.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useCategories>)
  })

  it('shows skeleton when channels are loading', () => {
    mockUseChannels.mockReturnValue({ data: undefined, isLoading: true, error: null } as ReturnType<
      typeof useChannels
    >)

    const { container } = renderSidebar()
    const rows = container.querySelectorAll('[data-testid="sidebar-skeleton-row"]')
    expect(rows.length).toBeGreaterThan(0)
  })

  it('shows skeleton on channels error', () => {
    mockUseChannels.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('Network error'),
    } as unknown as ReturnType<typeof useChannels>)

    const { container } = renderSidebar()
    const rows = container.querySelectorAll('[data-testid="sidebar-skeleton-row"]')
    expect(rows.length).toBeGreaterThan(0)
  })

  it('pushes a toast on channels error', () => {
    mockUseChannels.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('Network error'),
    } as unknown as ReturnType<typeof useChannels>)

    renderSidebar()

    expect(mockPush).toHaveBeenCalledWith('sidebar.channelsLoadError', 'error')
  })

  it('shows skeleton when playlists are loading', () => {
    mockUsePlaylists.mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
    } as ReturnType<typeof usePlaylists>)

    const { container } = renderSidebar()
    const rows = container.querySelectorAll('[data-testid="sidebar-skeleton-row"]')
    expect(rows.length).toBeGreaterThan(0)
  })

  it('shows skeleton on playlists error', () => {
    mockUsePlaylists.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('Network error'),
    } as unknown as ReturnType<typeof usePlaylists>)

    const { container } = renderSidebar()
    const rows = container.querySelectorAll('[data-testid="sidebar-skeleton-row"]')
    expect(rows.length).toBeGreaterThan(0)
  })

  it('pushes a toast on playlists error', () => {
    mockUsePlaylists.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('Network error'),
    } as unknown as ReturnType<typeof usePlaylists>)

    renderSidebar()

    expect(mockPush).toHaveBeenCalledWith('sidebar.playlistsLoadError', 'error')
  })

  it('does not push a toast when there is no error', () => {
    renderSidebar()
    expect(mockPush).not.toHaveBeenCalled()
  })
})

describe('Sidebar — primary navigation', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockPrefetchPlaylist.mockReset()
    mockUseChannels.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useChannels>)
    mockUsePlaylists.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof usePlaylists>)
    mockUseCategories.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useCategories>)
  })

  it('renders Home before Subscriptions', () => {
    const { getByText } = renderSidebar()

    const home = getByText('sidebar.homeLink')
    const subscriptions = getByText('sidebar.subscriptionsLink')

    expect(
      home.compareDocumentPosition(subscriptions) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('navigates to subscriptions from the Subscriptions item', async () => {
    const user = userEvent.setup()
    const { getByText } = render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Sidebar isOpen activeCategoryId={null} onAddChannel={vi.fn()} onAddPlaylist={vi.fn()} />
        <Routes>
          <Route path="/" element={null} />
          <Route path="/subscriptions" element={<div>subscriptions route</div>} />
        </Routes>
      </MemoryRouter>,
    )

    await user.click(getByText('sidebar.subscriptionsLink'))

    expect(getByText('subscriptions route')).toBeInTheDocument()
  })
})

describe('Sidebar — playlist icons', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockPrefetchPlaylist.mockReset()
    mockUseChannels.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useChannels>)
    mockUseCategories.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useCategories>)
  })

  it('renders watch-later icon for WATCH_LATER playlist', () => {
    const playlist: Playlist = {
      id: 1,
      slug: 'wl',
      name: 'À regarder plus tard',
      type: 'WATCH_LATER',
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
    }
    mockUsePlaylists.mockReturnValue({
      data: [playlist],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof usePlaylists>)

    const { container } = renderSidebar()
    expect(container.querySelector('[data-icon="watch-later"]')).toBeTruthy()
  })

  it('renders playlist icon for DEFAULT playlist', () => {
    const playlist: Playlist = {
      id: 2,
      slug: 'ma-playlist',
      name: 'Ma playlist',
      type: 'DEFAULT',
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
    }
    mockUsePlaylists.mockReturnValue({
      data: [playlist],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof usePlaylists>)

    const { container } = renderSidebar()
    expect(container.querySelector('[data-icon="playlist"]')).toBeTruthy()
  })

  it('prefetches playlist detail from sidebar hover and focus', async () => {
    const user = userEvent.setup()
    const playlist: Playlist = {
      id: 2,
      slug: 'ma-playlist',
      name: 'Ma playlist',
      type: 'DEFAULT',
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
    }
    mockUsePlaylists.mockReturnValue({
      data: [playlist],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof usePlaylists>)

    const { getByText } = renderSidebar()
    const playlistButton = getByText('Ma playlist').closest('button')
    expect(playlistButton).not.toBeNull()

    await user.hover(playlistButton!)
    playlistButton!.focus()

    expect(mockPrefetchPlaylist).toHaveBeenCalledWith('ma-playlist')
    expect(mockPrefetchPlaylist).toHaveBeenCalledTimes(2)
  })
})

describe('Sidebar — channel filtering by category', () => {
  const channels = [
    { id: 1, name: 'Tech Channel', avatarUrl: null, muted: false, categoryIds: [10] },
    { id: 2, name: 'Music Channel', avatarUrl: null, muted: false, categoryIds: [20] },
    { id: 3, name: 'No Category', avatarUrl: null, muted: false, categoryIds: [] },
  ]

  beforeEach(() => {
    mockPush.mockReset()
    mockPrefetchPlaylist.mockReset()
    mockUsePlaylists.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof usePlaylists>)
    mockUseCategories.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useCategories>)
    mockUseChannels.mockReturnValue({
      data: channels,
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useChannels>)
  })

  it('shows all channels when activeCategoryId is null', () => {
    const { getByText } = renderSidebar(null)
    expect(getByText('Tech Channel')).toBeTruthy()
    expect(getByText('Music Channel')).toBeTruthy()
    expect(getByText('No Category')).toBeTruthy()
  })

  it('shows only channels with matching categoryId when activeCategoryId is set', () => {
    const { getByText, queryByText } = renderSidebar(10)
    expect(getByText('Tech Channel')).toBeTruthy()
    expect(queryByText('Music Channel')).toBeNull()
    expect(queryByText('No Category')).toBeNull()
  })

  it('ctrl+click on a channel filters the subscriptions feed by that channel', () => {
    function LocationDisplay() {
      const location = useLocation()
      return <div data-testid="location">{`${location.pathname}${location.search}`}</div>
    }
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Sidebar isOpen activeCategoryId={null} onAddChannel={vi.fn()} onAddPlaylist={vi.fn()} />
        <LocationDisplay />
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByText('Tech Channel'), { ctrlKey: true })

    expect(screen.getByTestId('location')).toHaveTextContent('/subscriptions?channel=1')
  })
})
