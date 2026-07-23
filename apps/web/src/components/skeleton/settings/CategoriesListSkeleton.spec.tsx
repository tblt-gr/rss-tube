import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CategoriesListSkeleton } from '@/components/skeleton/settings/CategoriesListSkeleton'

describe('CategoriesListSkeleton', () => {
  it('renders the default number of rows', () => {
    render(<CategoriesListSkeleton />)
    expect(screen.getAllByTestId('categories-list-skeleton-row')).toHaveLength(6)
  })

  it('renders the requested number of rows', () => {
    render(<CategoriesListSkeleton count={2} />)
    expect(screen.getAllByTestId('categories-list-skeleton-row')).toHaveLength(2)
  })

  it('renders an avatar cluster per row', () => {
    render(<CategoriesListSkeleton count={3} />)
    expect(screen.getAllByTestId('categories-list-skeleton-avatars')).toHaveLength(3)
  })

  it('is hidden from assistive technology', () => {
    const { container } = render(<CategoriesListSkeleton count={1} />)
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true')
  })
})
