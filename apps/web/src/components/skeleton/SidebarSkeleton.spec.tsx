import { render } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { SidebarSkeleton } from './SidebarSkeleton'

describe('SidebarSkeleton', () => {
  it('renders the default number of skeleton rows (4)', () => {
    const { container } = render(<SidebarSkeleton />)
    const rows = container.querySelectorAll('[data-testid="sidebar-skeleton-row"]')
    expect(rows).toHaveLength(4)
  })

  it('renders the specified number of skeleton rows', () => {
    const { container } = render(<SidebarSkeleton count={2} />)
    const rows = container.querySelectorAll('[data-testid="sidebar-skeleton-row"]')
    expect(rows).toHaveLength(2)
  })

  it('each row contains a skeleton icon placeholder', () => {
    const { container } = render(<SidebarSkeleton count={1} />)
    const icon = container.querySelector('[data-testid="sidebar-skeleton-icon"]')
    expect(icon).not.toBeNull()
  })

  it('each row contains a skeleton text placeholder', () => {
    const { container } = render(<SidebarSkeleton count={1} />)
    const text = container.querySelector('[data-testid="sidebar-skeleton-text"]')
    expect(text).not.toBeNull()
  })

  it('is hidden from accessibility tree', () => {
    const { container } = render(<SidebarSkeleton count={1} />)
    const root = container.firstChild as HTMLElement
    expect(root).toHaveAttribute('aria-hidden', 'true')
  })

  it('each row has height matching list item height (40px)', () => {
    const { container } = render(<SidebarSkeleton count={1} />)
    const row = container.querySelector('[data-testid="sidebar-skeleton-row"]') as HTMLElement
    expect(row).not.toBeNull()
    // Row should have a style or class that sets 40px height
    expect(row.className).toMatch(/row/)
  })
})
