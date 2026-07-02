import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { NotFound } from '@/features/not-found/NotFound'

const navigateMock = vi.fn()

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => navigateMock,
  }
})

function renderNotFound(props?: { sidebarOpen?: boolean }) {
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <NotFound {...props} />
    </MemoryRouter>,
  )
}

describe('NotFound', () => {
  it('renders the 404 code, title and description', () => {
    renderNotFound()

    expect(screen.getByText('404')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'notFound.title' })).toBeInTheDocument()
    expect(screen.getByText('notFound.description')).toBeInTheDocument()
  })

  it('navigates back to the home page on click', async () => {
    const user = userEvent.setup()
    renderNotFound()

    await user.click(screen.getByRole('button', { name: 'notFound.backHome' }))

    expect(navigateMock).toHaveBeenCalledWith('/')
  })
})
