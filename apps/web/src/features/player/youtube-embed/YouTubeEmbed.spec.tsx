import { act, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { YouTubeEmbed } from '@/features/player/youtube-embed/YouTubeEmbed'

interface PlayerEvents {
  onReady: () => void
  onPlaybackRateChange: (event: { data: number }) => void
}

let events: PlayerEvents
const player = {
  setPlaybackRate: vi.fn(),
  loadVideoById: vi.fn(),
  destroy: vi.fn(),
}

class FakePlayer {
  constructor(_element: HTMLElement, options: { events: PlayerEvents }) {
    events = options.events
    return player
  }
}

async function renderReadyEmbed(props: Partial<Parameters<typeof YouTubeEmbed>[0]> = {}) {
  let setRate: (rate: number) => void = () => undefined
  const onPlayerReady = vi.fn((controls: { setPlaybackRate: (rate: number) => void }) => {
    setRate = controls.setPlaybackRate
  })
  const view = render(<YouTubeEmbed videoId="first" onPlayerReady={onPlayerReady} {...props} />)
  await waitFor(() => expect(events).toBeDefined())
  act(() => events.onReady())
  return { view, setRate: (rate: number) => setRate(rate) }
}

describe('YouTubeEmbed playback rate', () => {
  beforeEach(() => {
    events = undefined as unknown as PlayerEvents
    vi.clearAllMocks()
    vi.stubGlobal('YT', { Player: FakePlayer, PlayerState: { PLAYING: 1, ENDED: 0 } })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('exposes a setPlaybackRate control that drives the player', async () => {
    const { setRate } = await renderReadyEmbed()

    setRate(1.5)

    expect(player.setPlaybackRate).toHaveBeenLastCalledWith(1.5)
  })

  it('keeps the current rate when the video changes', async () => {
    const { view } = await renderReadyEmbed({ playbackRate: 1.25 })
    view.rerender(<YouTubeEmbed videoId="first" playbackRate={1.75} />)
    player.setPlaybackRate.mockClear()

    view.rerender(<YouTubeEmbed videoId="second" playbackRate={1.75} />)

    expect(player.loadVideoById).toHaveBeenCalledWith('second')
    expect(player.setPlaybackRate).toHaveBeenCalledWith(1.75)
  })

  it('reports rate changes made inside the YouTube player', async () => {
    const onPlaybackRateChange = vi.fn()
    await renderReadyEmbed({ onPlaybackRateChange })

    act(() => events.onPlaybackRateChange({ data: 2 }))

    expect(onPlaybackRateChange).toHaveBeenCalledWith(2)
  })

  it('does not send a rate back to the player that just reported or received it', async () => {
    const { view, setRate } = await renderReadyEmbed({ playbackRate: 1 })
    setRate(1.25)
    setRate(1.5)
    player.setPlaybackRate.mockClear()

    act(() => events.onPlaybackRateChange({ data: 1.25 }))
    view.rerender(<YouTubeEmbed videoId="first" playbackRate={1.25} />)
    act(() => events.onPlaybackRateChange({ data: 1.5 }))
    view.rerender(<YouTubeEmbed videoId="first" playbackRate={1.5} />)

    expect(player.setPlaybackRate).not.toHaveBeenCalled()
  })
})
