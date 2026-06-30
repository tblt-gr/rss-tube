import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Video } from '@shared/schemas/video.schema'
import { CarouselSection } from '@/components/ui/carousel-section/CarouselSection'

vi.mock('@/stores/player-store', () => ({
  usePlayerStore: (selector: (s: { queueNext: () => void }) => unknown) =>
    selector({
      queueNext: vi.fn(),
    }),
}))

vi.mock('@/hooks/use-channel-navigate-with-subscribe-check', () => ({
  useChannelNavigateWithSubscribeCheck: () => ({
    navigateToChannel: vi.fn(),
    pendingChannel: null,
    clearPendingChannel: vi.fn(),
  }),
}))

function makeVideo(id: number): Video {
  return {
    id,
    youtubeId: `video-${id}`,
    channelId: 1,
    channelName: 'Channel',
    channelYoutubeUrl: null,
    channelYoutubeId: null,
    channelAvatarUrl: null,
    title: `Video ${id}`,
    description: null,
    thumbnailUrl: null,
    publishedAt: '2024-01-01T00:00:00.000Z',
    duration: null,
    viewCount: null,
    isHidden: false,
    isShort: false,
    isLive: false,
    watchedAt: null,
    savedPosition: null,
    createdAt: '2024-01-01T00:00:00.000Z',
    isLiked: false,
  }
}

describe('CarouselSection', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('keeps final cards reachable when configured columns are wider than the viewport allows', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000)
    const user = userEvent.setup()

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <CarouselSection
          sectionId="latest"
          title="Latest"
          seeAllHref="/subscriptions"
          videos={Array.from({ length: 10 }, (_, index) => makeVideo(index + 1))}
          columnCount={8}
        />
      </MemoryRouter>,
    )

    const section = screen.getByRole('region', { name: 'Latest' })
    const nextButton = within(section).getByRole('button', { name: 'home.next' })

    for (let i = 0; i < 4; i += 1) {
      await user.click(nextButton)
    }

    expect(nextButton).not.toBeDisabled()
  })
})
