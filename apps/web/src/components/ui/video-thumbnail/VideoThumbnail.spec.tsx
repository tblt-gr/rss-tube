import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { VideoThumbnail } from '@/components/ui/video-thumbnail/VideoThumbnail'

describe('VideoThumbnail', () => {
  it('renders progress fill as a block element so percentage width applies correctly', () => {
    render(
      <VideoThumbnail
        thumbnailUrl="https://example.com/thumb.jpg"
        title="Video"
        onClick={() => {}}
        duration={200}
        savedPosition={50}
      />,
    )

    const progressBar = screen.getByRole('progressbar', { name: 'videoCard.watchProgress' })

    expect(progressBar.firstElementChild?.tagName).toBe('DIV')
  })
})
