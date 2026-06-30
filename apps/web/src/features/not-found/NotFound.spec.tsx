import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { NotFound } from '@/features/not-found/NotFound'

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

  it('links back to the home page', () => {
    renderNotFound()

    expect(screen.getByRole('link', { name: 'notFound.backHome' })).toHaveAttribute('href', '/')
  })
})
