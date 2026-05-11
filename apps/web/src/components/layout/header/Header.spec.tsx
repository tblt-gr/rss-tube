import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { Header } from './Header'

vi.mock('@/hooks/use-refresh', () => ({
  useRefresh: () => ({
    trigger: vi.fn(),
    isRefreshing: false,
    progress: { current: 0, total: 0 },
    error: null,
    clearError: vi.fn(),
  }),
}))

function renderHeader(route = '/') {
  return render(
    <MemoryRouter
      initialEntries={[route]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route path="*" element={<Header onMenuToggle={vi.fn()} />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Header', () => {
  const user = userEvent.setup()

  it('renders menu button', () => {
    renderHeader('/')

    expect(screen.getByRole('button', { name: /header.menuButton/i })).toBeInTheDocument()
  })

  it('calls onMenuToggle when menu button is clicked', async () => {
    const onMenuToggle = vi.fn()

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Header onMenuToggle={onMenuToggle} />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: /header.menuButton/i }))

    expect(onMenuToggle).toHaveBeenCalledOnce()
  })

  it('hides search bar on home route', () => {
    renderHeader('/')

    expect(screen.queryByRole('search')).not.toBeInTheDocument()
  })

  it('renders search bar on subscriptions route', () => {
    renderHeader('/subscriptions')

    expect(screen.getByRole('search')).toBeInTheDocument()
  })

  it('hides search bar on /settings', () => {
    renderHeader('/settings')

    expect(screen.queryByRole('search')).not.toBeInTheDocument()
  })

  it('hides search bar on /settings/configurations', () => {
    renderHeader('/settings/configurations')

    expect(screen.queryByRole('search')).not.toBeInTheDocument()
  })

  it('renders search bar on channel route', () => {
    renderHeader('/channel/some-id')

    expect(screen.getByRole('search')).toBeInTheDocument()
  })
})
