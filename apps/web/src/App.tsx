import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useCategories } from '@/api/categories'
import { generateSlug } from '@shared/slug'
import { useMediaQuery } from '@/hooks/use-media-query'
import { BREAKPOINT_QUERY } from '@/lib/breakpoints'
import { usePageTitle } from '@/hooks/use-page-title'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useMatch } from 'react-router-dom'
import { Header } from '@/components/layout/header/Header'
import { Sidebar } from '@/components/layout/sidebar/Sidebar'
import { PLAYER_STATE, usePlayerStore } from '@/stores/player-store'
import { useSearchStore } from '@/stores/search-store'
import { useAuthStore } from '@/stores/auth-store'
import { AddChannelDialog } from '@/features/channel/dialogs/AddChannelDialog'
import { Feed } from '@/features/feed/Feed'
import { Home } from '@/features/home/Home'
import { CreatePlaylistDialog } from '@/features/playlists/dialogs/CreatePlaylistDialog'
import { PlaylistView } from '@/features/playlists/PlaylistView'
import { PlaylistsMosaicView } from '@/features/playlists/PlaylistsMosaicView'
import { CategoriesTab } from '@/features/settings/categories/CategoriesTab'
import { ChannelsTab } from '@/features/settings/channels/ChannelsTab'
import { ConfigTab } from '@/features/settings/config/ConfigTab'
import { AccountTab } from '@/features/settings/account/AccountTab'
import { GlobalFiltersTab } from '@/features/settings/global-filters/GlobalFiltersTab'
import { ChannelPage } from '@/features/channel/ChannelPage'
import { NotFound } from '@/features/not-found/NotFound'
import { MarkersPage } from '@/features/markers/MarkersPage'
import { HistoryPage } from '@/features/history/HistoryPage'
import { StatsPage } from '@/features/stats/StatsPage'
import { SettingsPage } from '@/features/settings/SettingsPage'
import { ToastContainer } from '@/components/ui/toast/container/ToastContainer'
import { Player } from '@/features/player/Player'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { AuthDisabledBanner } from '@/features/auth/AuthDisabledBanner'
import { LoginPage } from '@/features/auth/LoginPage'
import { LogoutPage } from '@/features/auth/LogoutPage'
import { SetupPage } from '@/features/auth/SetupPage'
import { useScrollToTopOnRouteChange } from '@/hooks/use-scroll-to-top-on-route-change'
import { AUTH_ROUTES } from '@/lib/constants'
import { QUERY_STALE_TIMES } from '@/lib/query-cache'
import '@/styles/global.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: QUERY_STALE_TIMES.feed,
      retry: 1,
    },
  },
})

function AppShell() {
  return (
    <>
      <AuthDisabledBanner />
      <AppLayout />
      <Player />
    </>
  )
}

function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [showAddChannel, setShowAddChannel] = useState(false)
  const [showAddPlaylist, setShowAddPlaylist] = useState(false)
  const categoryMatch = useMatch('/subscriptions/:categorySlug')
  const { data: categories = [] } = useCategories()
  const activeCategoryId = useMemo(() => {
    const slug = categoryMatch?.params.categorySlug
    if (!slug) return null
    return categories.find((c) => generateSlug(c.name) === slug)?.id ?? null
  }, [categoryMatch, categories])
  const playerState = usePlayerStore((s) => s.playerState)
  const isMinimizing = usePlayerStore((s) => s.isMinimizing)
  const completeMinimize = usePlayerStore((s) => s.completeMinimize)
  const resetSearch = useSearchStore((s) => s.reset)
  const authEnabled = useAuthStore((s) => s.authEnabled)
  const collapseSidebar = useMediaQuery(BREAKPOINT_QUERY.xl)
  const sidebarOpenBeforeFullscreen = useRef(true)
  const sidebarOpenBeforeCollapse = useRef(true)
  const location = useLocation()
  useScrollToTopOnRouteChange()

  useEffect(() => {
    if (playerState === PLAYER_STATE.FULLSCREEN) {
      sidebarOpenBeforeFullscreen.current = sidebarOpen
      setSidebarOpen(false)
    }
  }, [playerState])

  useEffect(() => {
    if (collapseSidebar) {
      setSidebarOpen((prev) => {
        sidebarOpenBeforeCollapse.current = prev
        return false
      })
    } else {
      setSidebarOpen(sidebarOpenBeforeCollapse.current)
    }
  }, [collapseSidebar])

  useEffect(() => {
    if (!isMinimizing) return
    setSidebarOpen(sidebarOpenBeforeFullscreen.current)
    requestAnimationFrame(() => completeMinimize())
  }, [isMinimizing, completeMinimize])

  useEffect(() => {
    if (sidebarIsOverlay) setSidebarOpen(false)
    resetSearch()
  }, [location.pathname, resetSearch])

  const sidebarIsOverlay =
    sidebarOpen && (collapseSidebar || playerState === PLAYER_STATE.FULLSCREEN)

  const toggleSidebar = useCallback(() => setSidebarOpen((prev) => !prev), [])
  const openAddChannel = useCallback(() => setShowAddChannel(true), [])
  const openAddPlaylist = useCallback(() => setShowAddPlaylist(true), [])
  const closeSidebar = useCallback(() => setSidebarOpen(false), [])

  return (
    <>
      <Header onMenuToggle={toggleSidebar} />
      {sidebarIsOverlay && (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 54 }}
          onClick={closeSidebar}
          aria-hidden="true"
        />
      )}
      <Sidebar
        isOpen={sidebarOpen}
        isOverlay={sidebarIsOverlay}
        activeCategoryId={activeCategoryId}
        onAddChannel={openAddChannel}
        onAddPlaylist={openAddPlaylist}
        onClose={closeSidebar}
      />
      <Routes>
        <Route path="/" element={<Home sidebarOpen={sidebarOpen} />} />
        <Route
          path="/subscriptions"
          element={<Feed sidebarOpen={sidebarOpen} activeCategoryId={activeCategoryId} />}
        />
        <Route
          path="/subscriptions/:categorySlug"
          element={<Feed sidebarOpen={sidebarOpen} activeCategoryId={activeCategoryId} />}
        />
        <Route path="/playlists" element={<PlaylistsMosaicView sidebarOpen={sidebarOpen} />} />
        <Route path="/playlists/:slug" element={<PlaylistView sidebarOpen={sidebarOpen} />} />
        <Route path="/history" element={<HistoryPage sidebarOpen={sidebarOpen} />} />
        <Route path="/statistics" element={<StatsPage sidebarOpen={sidebarOpen} />} />
        <Route path="/markers" element={<MarkersPage sidebarOpen={sidebarOpen} />} />
        <Route path="/channel/:id" element={<ChannelPage sidebarOpen={sidebarOpen} />} />
        <Route path="/settings" element={<SettingsPage sidebarOpen={sidebarOpen} />}>
          <Route index element={<Navigate to="channels" replace />} />
          <Route path="channels" element={<ChannelsTab />} />
          <Route path="categories" element={<CategoriesTab />} />
          <Route path="configurations" element={<ConfigTab />} />
          <Route path="filters" element={<GlobalFiltersTab />} />
          {authEnabled && <Route path="account" element={<AccountTab />} />}
        </Route>
        <Route path="*" element={<NotFound sidebarOpen={sidebarOpen} />} />
      </Routes>
      {showAddChannel && (
        <AddChannelDialog
          onClose={() => setShowAddChannel(false)}
          initialCategoryId={activeCategoryId}
        />
      )}
      {showAddPlaylist && <CreatePlaylistDialog onClose={() => setShowAddPlaylist(false)} />}
    </>
  )
}

function AppRoutes() {
  usePageTitle()
  const authEnabled = useAuthStore((s) => s.authEnabled)

  return (
    <Routes>
      {authEnabled && (
        <>
          <Route path={AUTH_ROUTES.login} element={<LoginPage />} />
          <Route path={AUTH_ROUTES.logout} element={<LogoutPage />} />
          <Route path={AUTH_ROUTES.setup} element={<SetupPage />} />
        </>
      )}
      <Route path="*" element={<AppShell />} />
    </Routes>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
      <ToastContainer />
      {import.meta.env.DEV && <ReactQueryDevtools />}
    </QueryClientProvider>
  )
}
