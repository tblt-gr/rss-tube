import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { VideoDescription } from '@/features/player/video-description/VideoDescription'

const LONG_DESCRIPTION = `${'word '.repeat(60)}end`
const SHORT_DESCRIPTION = 'A short description.'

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

  it('does not show a toggle when the description is short', () => {
    render(<VideoDescription description={SHORT_DESCRIPTION} onTimecodeClick={vi.fn()} />)

    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('truncates a long description and expands it on toggle click', async () => {
    const user = userEvent.setup()
    render(<VideoDescription description={LONG_DESCRIPTION} onTimecodeClick={vi.fn()} />)

    expect(screen.queryByText(LONG_DESCRIPTION)).not.toBeInTheDocument()
    const showMore = screen.getByRole('button', { name: 'player.descriptionShowMore' })

    await user.click(showMore)

    expect(screen.getByText(LONG_DESCRIPTION)).toBeInTheDocument()
    const showLess = screen.getByRole('button', { name: 'player.descriptionShowLess' })

    await user.click(showLess)

    expect(screen.queryByText(LONG_DESCRIPTION)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'player.descriptionShowMore' })).toBeInTheDocument()
  })

  it('expands when clicking anywhere on the collapsed surface', async () => {
    const user = userEvent.setup()
    const { container } = render(
      <VideoDescription description={LONG_DESCRIPTION} onTimecodeClick={vi.fn()} />,
    )

    expect(screen.queryByText(LONG_DESCRIPTION)).not.toBeInTheDocument()

    await user.click(container.firstElementChild as HTMLElement)

    expect(screen.getByText(LONG_DESCRIPTION)).toBeInTheDocument()
  })
})
