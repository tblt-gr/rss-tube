import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { VideoDescription } from '@/features/player/video-description/VideoDescription'

describe('VideoDescription', () => {
  it('renders the header before the description content', () => {
    const { container } = render(
      <VideoDescription
        header={<div>1500 views • 2 days ago</div>}
        description={'Line 1\nLine 2'}
        onTimecodeClick={vi.fn()}
      />,
    )

    const wrapper = container.firstElementChild

    expect(wrapper?.firstElementChild).toHaveTextContent('1500 views • 2 days ago')
    expect(screen.getByText(/Line 1/)).toBeInTheDocument()
  })

  it('renders the header even when there is no description', () => {
    render(
      <VideoDescription
        header={<div>1500 views • 2 days ago</div>}
        description={null}
        onTimecodeClick={vi.fn()}
      />,
    )

    expect(screen.getByText('1500 views • 2 days ago')).toBeInTheDocument()
  })
})
