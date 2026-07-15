import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { MobileBottomNav } from '@/components/layout/mobile-bottom-nav/MobileBottomNav'

function renderNav(initialPath: string) {
  return render(
    <MemoryRouter
      initialEntries={[initialPath]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <MobileBottomNav />
    </MemoryRouter>,
  )
}

const ROUTES = [
  ['sidebar.homeLink', '/'],
  ['sidebar.subscriptionsLink', '/subscriptions'],
  ['sidebar.playlistsLink', '/playlists'],
  ['sidebar.markersLink', '/markers'],
  ['sidebar.historyLink', '/history'],
  ['sidebar.stats', '/statistics'],
] as const

describe('MobileBottomNav', () => {
  it('renders the six navigation destinations with correct routes', () => {
    const { getByRole } = renderNav('/')
    for (const [label, path] of ROUTES) {
      const link = getByRole('link', { name: label })
      expect(link).toHaveAttribute('href', path)
    }
  })

  it('marks the current route as active with aria-current', () => {
    const { getByRole } = renderNav('/playlists')
    expect(getByRole('link', { name: 'sidebar.playlistsLink' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(getByRole('link', { name: 'sidebar.homeLink' })).not.toHaveAttribute('aria-current')
  })

  it('keeps subscriptions active on a category sub-route', () => {
    const { getByRole } = renderNav('/subscriptions/tech')
    expect(getByRole('link', { name: 'sidebar.subscriptionsLink' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('does not activate home on other routes', () => {
    const { getByRole } = renderNav('/history')
    expect(getByRole('link', { name: 'sidebar.homeLink' })).not.toHaveAttribute('aria-current')
    expect(getByRole('link', { name: 'sidebar.historyLink' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })
})
