import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '@/App'
import { useAuthStore } from '@/stores/auth-store'

const mockUseMediaQuery = vi.fn()
const mockResetSearch = vi.fn()
const mockCompleteMinimize = vi.fn()
let mockPlayerState = 'hidden'
let mockIsMinimizing = false

let mockAuthEnabled = false

vi.mock('@/api/auth', () => ({
  getAuthStatus: vi.fn(async () => ({ authEnabled: mockAuthEnabled, setupRequired: false })),
  refreshToken: vi.fn().mockRejectedValue(new Error()),
  logout: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('@/lib/socket', () => ({
  socket: { connect: vi.fn(), disconnect: vi.fn(), on: vi.fn(), off: vi.fn() },
}))

vi.mock('@/hooks/use-media-query', () => ({
  useMediaQuery: (query: string) => mockUseMediaQuery(query),
}))

vi.mock('@/hooks/use-page-title', () => ({
  usePageTitle: vi.fn(),
}))

vi.mock('@/hooks/use-scroll-to-top-on-route-change', () => ({
  useScrollToTopOnRouteChange: vi.fn(),
}))

vi.mock('@/stores/player-store', () => ({
  PLAYER_STATE: {
    HIDDEN: 'hidden',
    MINI: 'mini',
    FULLSCREEN: 'fullscreen',
  },
  usePlayerStore: (
    selector: (state: {
      playerState: string
      isMinimizing: boolean
      completeMinimize: () => void
    }) => unknown,
  ) =>
    selector({
      playerState: mockPlayerState,
      isMinimizing: mockIsMinimizing,
      completeMinimize: mockCompleteMinimize,
    }),
}))

vi.mock('@/stores/search-store', () => ({
  useSearchStore: (selector: (state: { reset: () => void }) => unknown) =>
    selector({ reset: mockResetSearch }),
}))

vi.mock('@/components/layout/header/Header', () => ({
  Header: ({ onMenuToggle }: { onMenuToggle: () => void }) => (
    <button type="button" onClick={onMenuToggle}>
      toggle sidebar
    </button>
  ),
}))

vi.mock('@/components/layout/sidebar/Sidebar', () => ({
  Sidebar: ({ isOpen, isOverlay }: { isOpen: boolean; isOverlay: boolean }) => (
    <aside data-testid="sidebar" data-open={String(isOpen)} data-overlay={String(isOverlay)} />
  ),
}))

vi.mock('@/features/feed/add-channel-dialog/AddChannelDialog', () => ({
  AddChannelDialog: () => null,
}))

vi.mock('@/features/feed/Feed', () => ({
  Feed: () => <main>subscriptions</main>,
}))

vi.mock('@/features/home/Home', () => ({
  Home: () => <main>home</main>,
}))

vi.mock('@/features/playlists/dialogs/CreatePlaylistDialog', () => ({
  CreatePlaylistDialog: () => null,
}))

vi.mock('@/features/playlists/PlaylistView', () => ({
  PlaylistView: () => <main>playlist</main>,
}))

vi.mock('@/features/playlists/PlaylistsMosaicView', () => ({
  PlaylistsMosaicView: () => <main>playlists</main>,
}))

vi.mock('@/features/settings/categories/CategoriesTab', () => ({
  CategoriesTab: () => <section>categories</section>,
}))

vi.mock('@/features/settings/channels/ChannelsTab', () => ({
  ChannelsTab: () => <section>channels</section>,
}))

vi.mock('@/features/settings/config/ConfigTab', () => ({
  ConfigTab: () => <section>config</section>,
}))

vi.mock('@/features/settings/global-filters/GlobalFiltersTab', () => ({
  GlobalFiltersTab: () => <section>filters</section>,
}))

vi.mock('@/features/channel/ChannelPage', () => ({
  ChannelPage: () => <main>channel</main>,
}))

vi.mock('@/features/markers/MarkersPage', () => ({
  MarkersPage: () => <main>markers</main>,
}))

vi.mock('@/features/settings/SettingsPage', () => ({
  SettingsPage: () => <main>settings</main>,
}))

vi.mock('@/components/ui/toast/container/ToastContainer', () => ({
  ToastContainer: () => null,
}))

vi.mock('@/features/player/Player', () => ({
  Player: () => null,
}))

vi.mock('@/features/auth/LoginPage', () => ({
  LoginPage: () => <main>login</main>,
}))

vi.mock('@/features/auth/SetupPage', () => ({
  SetupPage: () => <main>setup</main>,
}))

vi.mock('@/features/auth/LogoutPage', () => ({
  LogoutPage: () => <main>logout</main>,
}))

vi.mock('@/features/not-found/NotFound', () => ({
  NotFound: () => <main>not found</main>,
}))

describe('App layout', () => {
  beforeEach(() => {
    mockUseMediaQuery.mockReturnValue(true)
    mockResetSearch.mockReset()
    mockCompleteMinimize.mockReset()
    mockPlayerState = 'hidden'
    mockIsMinimizing = false
    mockAuthEnabled = false
    useAuthStore.setState({
      accessToken: null,
      authEnabled: true,
      setupRequired: false,
      isInitialized: false,
      pendingRefresh: null,
    })
    window.history.replaceState({}, '', '/')
  })

  it('keeps the overlay sidebar open after toggling it on mobile', async () => {
    render(<App />)

    await waitFor(() => {
      expect(screen.getByTestId('sidebar')).toHaveAttribute('data-open', 'false')
    })

    await userEvent.click(screen.getByRole('button', { name: 'toggle sidebar' }))

    expect(screen.getByTestId('sidebar')).toHaveAttribute('data-open', 'true')
    expect(screen.getByTestId('sidebar')).toHaveAttribute('data-overlay', 'true')
  })

  it('does not reset search when the player enters fullscreen without route navigation', async () => {
    mockUseMediaQuery.mockReturnValue(false)
    const { rerender } = render(<App />)

    await waitFor(() => {
      expect(mockResetSearch).toHaveBeenCalledTimes(1)
    })

    mockResetSearch.mockClear()
    mockPlayerState = 'fullscreen'
    rerender(<App />)

    await waitFor(() => {
      expect(screen.getByTestId('sidebar')).toHaveAttribute('data-open', 'false')
    })
    expect(mockResetSearch).not.toHaveBeenCalled()
  })

  it.each(['/login', '/setup', '/logout'])(
    'renders the not-found page on %s when auth is disabled',
    async (path) => {
      window.history.replaceState({}, '', path)
      render(<App />)

      await waitFor(() => {
        expect(screen.getByText('not found')).toBeInTheDocument()
      })
    },
  )

  it('renders the login page when auth is enabled', async () => {
    mockAuthEnabled = true
    window.history.replaceState({}, '', '/login')
    render(<App />)

    await waitFor(() => {
      expect(screen.getByText('login')).toBeInTheDocument()
    })
  })
})
