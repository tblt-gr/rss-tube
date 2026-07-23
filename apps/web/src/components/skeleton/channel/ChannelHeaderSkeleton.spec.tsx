import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ChannelHeaderSkeleton } from '@/components/skeleton/channel/ChannelHeaderSkeleton'

describe('ChannelHeaderSkeleton', () => {
  it('renders the avatar, title and count placeholders', () => {
    render(<ChannelHeaderSkeleton />)
    expect(screen.getByTestId('channel-header-skeleton-avatar')).toBeInTheDocument()
    expect(screen.getByTestId('channel-header-skeleton-title')).toBeInTheDocument()
    expect(screen.getByTestId('channel-header-skeleton-count')).toBeInTheDocument()
  })

  it('renders two action placeholders', () => {
    render(<ChannelHeaderSkeleton />)
    expect(screen.getAllByTestId('channel-header-skeleton-action')).toHaveLength(2)
  })

  it('hides the header from assistive technology', () => {
    render(<ChannelHeaderSkeleton />)
    expect(
      screen.getByTestId('channel-header-skeleton-title').closest('[aria-hidden="true"]'),
    ).not.toBeNull()
  })
})
