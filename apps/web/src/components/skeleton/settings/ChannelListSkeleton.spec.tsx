import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ChannelListSkeleton } from '@/components/skeleton/settings/ChannelListSkeleton'

describe('ChannelListSkeleton', () => {
  it('renders the default number of rows', () => {
    render(<ChannelListSkeleton />)
    expect(screen.getAllByTestId('channel-list-skeleton-row')).toHaveLength(8)
  })

  it('renders the requested number of rows', () => {
    render(<ChannelListSkeleton count={3} />)
    expect(screen.getAllByTestId('channel-list-skeleton-row')).toHaveLength(3)
  })

  it('renders one avatar per row', () => {
    render(<ChannelListSkeleton count={4} />)
    expect(screen.getAllByTestId('channel-list-skeleton-avatar')).toHaveLength(4)
  })

  it('is hidden from assistive technology', () => {
    const { container } = render(<ChannelListSkeleton count={1} />)
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true')
  })
})
