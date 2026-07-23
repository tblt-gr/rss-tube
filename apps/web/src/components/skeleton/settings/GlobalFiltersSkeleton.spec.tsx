import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { GlobalFiltersSkeleton } from '@/components/skeleton/settings/GlobalFiltersSkeleton'

describe('GlobalFiltersSkeleton', () => {
  it('renders the default number of cards', () => {
    render(<GlobalFiltersSkeleton />)
    expect(screen.getAllByTestId('global-filters-skeleton-card')).toHaveLength(6)
  })

  it('renders the requested number of cards', () => {
    render(<GlobalFiltersSkeleton count={4} />)
    expect(screen.getAllByTestId('global-filters-skeleton-card')).toHaveLength(4)
  })

  it('is hidden from assistive technology', () => {
    const { container } = render(<GlobalFiltersSkeleton count={1} />)
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true')
  })
})
