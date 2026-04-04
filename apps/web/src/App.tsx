import { useCallback, useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Header } from '@/components/header'
import { Sidebar } from '@/components/sidebar'
import { AddChannelDialog } from '@/features/feed/AddChannelDialog'
import { Feed } from '@/features/feed/Feed'
import { CreatePlaylistDialog } from '@/features/playlists/CreatePlaylistDialog'
import { PlaylistView } from '@/features/playlists/PlaylistView'
import { SettingsDialog } from '@/features/settings/SettingsDialog'
import { ToastContainer } from '@/components/toast/ToastContainer'
import { Player } from '@/components/player/player'
import '@/styles/global.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60,
      retry: 1,
    },
  },
})

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [showAddChannel, setShowAddChannel] = useState(false)
  const [showAddPlaylist, setShowAddPlaylist] = useState(false)
  const [showSettings, setShowSettings] = useState(false)

  const toggleSidebar = useCallback(() => setSidebarOpen((prev) => !prev), [])

  const openAddChannel = useCallback(() => setShowAddChannel(true), [])
  const openAddPlaylist = useCallback(() => setShowAddPlaylist(true), [])

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Header onMenuToggle={toggleSidebar} onSettingsOpen={() => setShowSettings(true)} />
        <Sidebar
          isOpen={sidebarOpen}
          onAddChannel={openAddChannel}
          onAddPlaylist={openAddPlaylist}
        />
        <Routes>
          <Route path="/" element={<Feed sidebarOpen={sidebarOpen} />} />
          <Route
            path="/playlists/:id"
            element={<PlaylistView sidebarOpen={sidebarOpen} />}
          />
        </Routes>
        {showAddChannel && <AddChannelDialog onClose={() => setShowAddChannel(false)} />}
        {showAddPlaylist && <CreatePlaylistDialog onClose={() => setShowAddPlaylist(false)} />}
        {showSettings && <SettingsDialog onClose={() => setShowSettings(false)} />}
      </BrowserRouter>
      <Player />
      <ToastContainer />
      {import.meta.env.DEV && <ReactQueryDevtools />}
    </QueryClientProvider>
  )
}
