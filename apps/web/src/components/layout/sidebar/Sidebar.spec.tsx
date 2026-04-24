import { render } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { Sidebar } from './Sidebar'

const mockPush = vi.fn()

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: typeof mockPush }) => unknown) =>
    selector({ push: mockPush }),
}))

vi.mock('@/api/channels', () => ({
  useChannels: vi.fn(),
}))

vi.mock('@/api/playlists', () => ({
  usePlaylists: vi.fn(),
}))

import { useChannels } from '@/api/channels'
import { usePlaylists } from '@/api/playlists'

const mockUseChannels = vi.mocked(useChannels)
const mockUsePlaylists = vi.mocked(usePlaylists)

function renderSidebar() {
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Sidebar isOpen onAddChannel={vi.fn()} onAddPlaylist={vi.fn()} />
    </MemoryRouter>,
  )
}

describe('Sidebar — error handling', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockUseChannels.mockReturnValue({ data: [], isLoading: false, error: null } as unknown as ReturnType<typeof useChannels>)
    mockUsePlaylists.mockReturnValue({ data: [], isLoading: false, error: null } as unknown as ReturnType<typeof usePlaylists>)
  })

  it('shows skeleton when channels are loading', () => {
    mockUseChannels.mockReturnValue({ data: undefined, isLoading: true, error: null } as ReturnType<typeof useChannels>)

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
    mockUsePlaylists.mockReturnValue({ data: undefined, isLoading: true, error: null } as ReturnType<typeof usePlaylists>)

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

describe('Sidebar — playlist icons', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockUseChannels.mockReturnValue({ data: [], isLoading: false, error: null } as unknown as ReturnType<typeof useChannels>)
  })

  it('renders watch-later icon for WATCH_LATER playlist', () => {
    mockUsePlaylists.mockReturnValue({
      data: [{ id: 1, name: 'À regarder plus tard', type: 'WATCH_LATER' }],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof usePlaylists>)

    const { container } = renderSidebar()
    const svgs = container.querySelectorAll('svg')
    const paths = Array.from(svgs).map((svg) => svg.querySelector('path')?.getAttribute('d'))
    const watchLaterPath = 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2Zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8Zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67V7Z'
    expect(paths).toContain(watchLaterPath)
  })

  it('renders playlist icon for DEFAULT playlist', () => {
    mockUsePlaylists.mockReturnValue({
      data: [{ id: 2, name: 'Ma playlist', type: 'DEFAULT' }],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof usePlaylists>)

    const { container } = renderSidebar()
    const svgs = container.querySelectorAll('svg')
    const paths = Array.from(svgs).map((svg) => svg.querySelector('path')?.getAttribute('d'))
    const playlistPath = 'M4 6h16v2H4V6Zm0 4h16v2H4v-2Zm0 4h10v2H4v-2Z'
    expect(paths).toContain(playlistPath)
  })
})
