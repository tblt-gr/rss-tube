import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { Header } from '@/components/layout/header/Header'

const { triggerMock } = vi.hoisted(() => ({ triggerMock: vi.fn() }))

vi.mock('@/hooks/use-refresh', () => ({
  useRefresh: () => ({
    trigger: triggerMock,
    isRefreshing: false,
    progress: { current: 0, total: 0 },
    error: null,
    clearError: vi.fn(),
  }),
}))

function renderHeader(route = '/', activeCategoryId: number | null = null) {
  return render(
    <MemoryRouter
      initialEntries={[route]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route
          path="*"
          element={<Header onMenuToggle={vi.fn()} activeCategoryId={activeCategoryId} />}
        />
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

  it('renders mobile search icon on routes where search is shown', () => {
    renderHeader('/subscriptions')

    expect(screen.getByRole('button', { name: /header.searchButton/i })).toBeInTheDocument()
  })

  it('does not render mobile search icon on home route', () => {
    renderHeader('/')

    expect(screen.queryByRole('button', { name: /header.searchButton/i })).not.toBeInTheDocument()
  })

  it('shows mobile search overlay when search icon is clicked', async () => {
    renderHeader('/subscriptions')

    await user.click(screen.getByRole('button', { name: /header.searchButton/i }))

    expect(screen.getByRole('button', { name: /header.backButton/i })).toBeInTheDocument()
  })

  it('hides mobile search overlay when back button is clicked', async () => {
    renderHeader('/subscriptions')

    await user.click(screen.getByRole('button', { name: /header.searchButton/i }))
    await user.click(screen.getByRole('button', { name: /header.backButton/i }))

    expect(screen.queryByRole('button', { name: /header.backButton/i })).not.toBeInTheDocument()
  })

  it('clears search query when mobile search is closed via back button', async () => {
    renderHeader('/subscriptions')

    await user.click(screen.getByRole('button', { name: /header.searchButton/i }))
    const overlay = screen.getByRole('button', { name: /header.backButton/i }).closest('div')!
    await user.type(within(overlay).getByRole('searchbox'), 'hello')
    await user.click(screen.getByRole('button', { name: /header.backButton/i }))

    expect(screen.queryByRole('button', { name: /header.backButton/i })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /header.searchButton/i }))
    const reopenedOverlay = screen.getByRole('button', { name: /header.backButton/i }).closest('div')!
    expect(within(reopenedOverlay).getByRole('searchbox')).toHaveValue('')
  })

  it('closes mobile search overlay on Escape key', async () => {
    renderHeader('/subscriptions')

    await user.click(screen.getByRole('button', { name: /header.searchButton/i }))
    await user.keyboard('{Escape}')

    expect(screen.queryByRole('button', { name: /header.backButton/i })).not.toBeInTheDocument()
  })

  describe('refresh button', () => {
    beforeEach(() => {
      triggerMock.mockClear()
    })

    it('refreshes the whole feed on subscriptions route', async () => {
      renderHeader('/subscriptions')

      await user.click(screen.getByRole('button', { name: /header.refreshButton/i }))

      expect(triggerMock).toHaveBeenCalledWith({})
    })

    it('refreshes only the channel on channel route', async () => {
      renderHeader('/channel/UC_test')

      await user.click(screen.getByRole('button', { name: /header.refreshButton/i }))

      expect(triggerMock).toHaveBeenCalledWith({ channelId: 'UC_test' })
    })

    it('refreshes only the category on a category route', async () => {
      renderHeader('/subscriptions/tech', 7)

      await user.click(screen.getByRole('button', { name: /header.refreshButton/i }))

      expect(triggerMock).toHaveBeenCalledWith({ categoryId: 7 })
    })
  })
})
