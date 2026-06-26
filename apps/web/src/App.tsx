import { useCallback, useEffect, useRef, useState } from 'react'
import { useCategories } from '@/api/categories'
import { generateSlug } from '@shared/slug'
import { useMediaQuery } from '@/hooks/use-media-query'
import { usePageTitle } from '@/hooks/use-page-title'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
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

function FeedWithCategory({
  sidebarOpen,
  activeCategoryId,
  onCategoryChange,
}: {
  sidebarOpen: boolean
  activeCategoryId: number | null
  onCategoryChange: (id: number | null) => void
}) {
  const { categorySlug } = useParams<{ categorySlug: string }>()
  const { data: categories = [] } = useCategories()

  useEffect(() => {
    if (!categorySlug) return
    const found = categories.find((c) => generateSlug(c.name) === categorySlug)
    onCategoryChange(found?.id ?? null)
  }, [categories, categorySlug, onCategoryChange])

  return <Feed sidebarOpen={sidebarOpen} activeCategoryId={activeCategoryId} />
}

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
  const [activeCategoryId, setActiveCategoryId] = useState<number | null>(null)
  const playerState = usePlayerStore((s) => s.playerState)
  const isMinimizing = usePlayerStore((s) => s.isMinimizing)
  const completeMinimize = usePlayerStore((s) => s.completeMinimize)
  const resetSearch = useSearchStore((s) => s.reset)
  const authEnabled = useAuthStore((s) => s.authEnabled)
  const isMobile = useMediaQuery('(max-width: 900px)')
  const sidebarOpenBeforeFullscreen = useRef(true)
  const sidebarOpenBeforeMobile = useRef(true)
  const location = useLocation()
  useScrollToTopOnRouteChange()
  usePageTitle()

  useEffect(() => {
    if (playerState === PLAYER_STATE.FULLSCREEN) {
      sidebarOpenBeforeFullscreen.current = sidebarOpen
      setSidebarOpen(false)
    }
  }, [playerState])

  useEffect(() => {
    if (isMobile) {
      setSidebarOpen((prev) => {
        sidebarOpenBeforeMobile.current = prev
        return false
      })
    } else {
      setSidebarOpen(sidebarOpenBeforeMobile.current)
    }
  }, [isMobile])

  useEffect(() => {
    if (!isMinimizing) return
    setSidebarOpen(sidebarOpenBeforeFullscreen.current)
    requestAnimationFrame(() => completeMinimize())
  }, [isMinimizing, completeMinimize])

  useEffect(() => {
    if (!location.pathname.startsWith('/subscriptions/')) setActiveCategoryId(null)
    if (sidebarIsOverlay) setSidebarOpen(false)
    resetSearch()
  }, [location.pathname, resetSearch])

  const sidebarIsOverlay = sidebarOpen && (isMobile || playerState === PLAYER_STATE.FULLSCREEN)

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
          element={
            <FeedWithCategory
              sidebarOpen={sidebarOpen}
              activeCategoryId={activeCategoryId}
              onCategoryChange={setActiveCategoryId}
            />
          }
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

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/logout" element={<LogoutPage />} />
            <Route path="/setup" element={<SetupPage />} />
            <Route path="*" element={<AppShell />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
      <ToastContainer />
      {import.meta.env.DEV && <ReactQueryDevtools />}
    </QueryClientProvider>
  )
}
