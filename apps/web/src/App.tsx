import { useCallback, useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Header } from '@/components/header'
import { Sidebar } from '@/components/sidebar'
import { AddChannelDialog } from '@/features/feed/AddChannelDialog'
import { Feed } from '@/features/feed/Feed'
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
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [showAddChannel, setShowAddChannel] = useState(false)

  const toggleSidebar = useCallback(() => setSidebarOpen((prev) => !prev), [])
  const closeSidebar = useCallback(() => setSidebarOpen(false), [])

  const openAddChannel = useCallback(() => {
    setShowAddChannel(true)
    setSidebarOpen(false)
  }, [])

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Header onMenuToggle={toggleSidebar} />
        <Sidebar isOpen={sidebarOpen} onClose={closeSidebar} onAddChannel={openAddChannel} />
        <Routes>
          <Route path="/" element={<Feed />} />
        </Routes>
        {showAddChannel && <AddChannelDialog onClose={() => setShowAddChannel(false)} />}
      </BrowserRouter>
      {import.meta.env.DEV && <ReactQueryDevtools />}
    </QueryClientProvider>
  )
}
