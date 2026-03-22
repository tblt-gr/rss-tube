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
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [showAddChannel, setShowAddChannel] = useState(false)

  const toggleSidebar = useCallback(() => setSidebarOpen((prev) => !prev), [])

  const openAddChannel = useCallback(() => setShowAddChannel(true), [])

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Header onMenuToggle={toggleSidebar} />
        <Sidebar isOpen={sidebarOpen} onAddChannel={openAddChannel} />
        <Routes>
          <Route path="/" element={<Feed sidebarOpen={sidebarOpen} />} />
        </Routes>
        {showAddChannel && <AddChannelDialog onClose={() => setShowAddChannel(false)} />}
      </BrowserRouter>
      {import.meta.env.DEV && <ReactQueryDevtools />}
    </QueryClientProvider>
  )
}
