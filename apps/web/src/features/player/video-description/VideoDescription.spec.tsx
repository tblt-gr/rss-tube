import { fireEvent, render, screen } from '@testing-library/react'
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

  describe('YouTube links', () => {
    const URL_VIDEO = 'https://youtu.be/s3RdriI6sa0?t=90'
    const video = { kind: 'video', youtubeId: 's3RdriI6sa0', startSeconds: 90 }

    function renderLinks(description: string, onYoutubeLinkClick = vi.fn()) {
      const view = render(
        <VideoDescription
          description={description}
          onTimecodeClick={vi.fn()}
          onYoutubeLinkClick={onYoutubeLinkClick}
        />,
      )
      return { ...view, onYoutubeLinkClick }
    }

    it('never cuts a URL that follows a line break when collapsed', () => {
      const url = 'https://www.youtube.com/@a-rather-long-channel-handle'
      renderLinks(`${'word\n'.repeat(36)}${url}\n${'word\n'.repeat(20)}`)

      for (const link of screen.queryAllByRole('link')) {
        expect(link).toHaveAttribute('href', url)
      }
    })

    it('keeps a long URL whole when nothing precedes it', () => {
      const url = `https://www.youtube.com/@${'a'.repeat(220)}`
      renderLinks(`${url} and more`)

      expect(screen.getByRole('link')).toHaveAttribute('href', url)
    })

    it('keeps the anchor pointing to the original URL', () => {
      renderLinks(`See ${URL_VIDEO}`)

      const link = screen.getByRole('link', { name: URL_VIDEO })
      expect(link).toHaveAttribute('href', URL_VIDEO)
      expect(link).toHaveAttribute('target', '_blank')
      expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    })

    it('intercepts a plain primary click', () => {
      const { onYoutubeLinkClick } = renderLinks(`See ${URL_VIDEO}`)

      const notPrevented = fireEvent.click(screen.getByRole('link'))

      expect(notPrevented).toBe(false)
      expect(onYoutubeLinkClick).toHaveBeenCalledWith(video)
    })

    it.each([
      ['ctrl', { ctrlKey: true }],
      ['meta', { metaKey: true }],
      ['shift', { shiftKey: true }],
      ['alt', { altKey: true }],
      ['middle button', { button: 1 }],
    ])('keeps the browser default on a %s click', (_name, init) => {
      const { onYoutubeLinkClick } = renderLinks(`See ${URL_VIDEO}`)

      const notPrevented = fireEvent.click(screen.getByRole('link'), init)

      expect(notPrevented).toBe(true)
      expect(onYoutubeLinkClick).not.toHaveBeenCalled()
    })

    it('keeps the browser default without a handler', () => {
      render(<VideoDescription description={URL_VIDEO} onTimecodeClick={vi.fn()} />)

      expect(fireEvent.click(screen.getByRole('link'))).toBe(true)
    })

    it('leaves other links and hashtags untouched', () => {
      const { onYoutubeLinkClick } = renderLinks('https://example.com #music')

      for (const link of screen.getAllByRole('link')) {
        expect(fireEvent.click(link)).toBe(true)
      }
      expect(onYoutubeLinkClick).not.toHaveBeenCalled()
    })

    it('does not expand a collapsed description when a link is clicked', () => {
      const description = `${URL_VIDEO} ${LONG_DESCRIPTION}`
      const { onYoutubeLinkClick } = renderLinks(description)

      fireEvent.click(screen.getByRole('link'))

      expect(onYoutubeLinkClick).toHaveBeenCalledOnce()
      expect(screen.getByRole('button', { name: 'player.descriptionShowMore' })).toBeInTheDocument()
    })
  })
})
