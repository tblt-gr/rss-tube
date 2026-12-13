import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Video } from '@shared/schemas/video.schema'
import { Player } from '@/features/player/Player'
import { PLAYER_STATE, usePlayerStore } from '@/stores/player-store'
import styles from '@/features/player/Player.module.css'

const mocks = vi.hoisted(() => ({
  settings: { defaultPlaybackSpeed: 1.25, hideWatchedGlobal: false },
  setPlaybackRate: vi.fn(),
  embed: null as {
    videoId: string
    playbackRate: number
    onPlaybackRateChange: (rate: number) => void
  } | null,
}))

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, unknown>) =>
      opts ? [key, ...Object.values(opts)].join(' ') : key,
  }),
}))

vi.mock('@/features/player/youtube-embed/YouTubeEmbed', async () => {
  const { useEffect } = await import('react')
  return {
    YouTubeEmbed: (props: {
      videoId: string
      playbackRate: number
      onPlaybackRateChange: (rate: number) => void
      onPlayerReady: (controls: Record<string, unknown>) => void
    }) => {
      mocks.embed = props
      useEffect(() => {
        props.onPlayerReady({
          togglePlayPause: vi.fn(),
          seekTo: vi.fn(),
          getCurrentTime: () => 0,
          getDuration: () => 0,
          setPlaybackRate: mocks.setPlaybackRate,
        })
      }, [])
      return <div />
    },
  }
})

vi.mock('@/api/settings', () => ({ useSettings: () => ({ data: mocks.settings }) }))
vi.mock('@/api/videos', () => ({
  useLikeVideo: () => ({ mutate: vi.fn(), isPending: false }),
  useUnlikeVideo: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateVideoPosition: () => ({ mutate: vi.fn() }),
  useMaterializeExternalVideo: () => ({ mutateAsync: vi.fn() }),
}))
vi.mock('@/api/markers', () => ({
  useDeleteMarker: () => ({ mutate: vi.fn() }),
  useMarkers: () => ({ data: [] }),
  useCreateMarker: () => ({ mutate: vi.fn() }),
}))
vi.mock('@/api/history', () => ({
  useOpenWatchSession: () => ({ mutateAsync: () => new Promise(() => {}) }),
  useHeartbeatSession: () => ({ mutate: vi.fn() }),
  useCloseWatchSession: () => ({ mutate: vi.fn() }),
}))
vi.mock('@/hooks/use-video-actions', () => ({
  useVideoActions: () => ({
    handleWatchLater: vi.fn(),
    handleSaveToPlaylist: vi.fn(),
    playlistSelectorDialog: null,
  }),
}))
vi.mock('@/hooks/use-channel-navigate-with-subscribe-check', () => ({
  useChannelNavigateWithSubscribeCheck: () => ({
    navigateToChannel: vi.fn(),
    pendingChannel: null,
    clearPendingChannel: vi.fn(),
  }),
}))
vi.mock('@/features/player/PlayerSidePanel', () => ({ PlayerSidePanel: () => null }))

const makeVideo = (id: number): Video => ({
  id,
  youtubeId: `yt${id}`,
  channelId: 1,
  channelName: 'Channel',
  channelYoutubeUrl: null,
  channelYoutubeId: null,
  channelAvatarUrl: null,
  title: `Video ${id}`,
  description: null,
  thumbnailUrl: null,
  publishedAt: new Date().toISOString(),
  duration: null,
  isHidden: false,
  isShort: false,
  isLive: false,
  savedPosition: null,
  viewCount: null,
  watchedAt: null,
  createdAt: new Date().toISOString(),
  isLiked: false,
})

const BUTTON = /^player\.playbackSpeed\.button/

function renderPlayer() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <Player />
        <input aria-label="field" />
        <textarea aria-label="area" />
        <select aria-label="list" />
        <div contentEditable suppressContentEditableWarning data-testid="editable" />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function area(container: HTMLElement, className: string) {
  return within(container.getElementsByClassName(className)[0] as HTMLElement)
}

function press(key: string, target: Element = document.body, init: KeyboardEventInit = {}) {
  act(() => {
    fireEvent.keyDown(target, { key, shiftKey: true, ...init })
  })
}

const rate = () => mocks.embed?.playbackRate

describe('player playback speed', () => {
  beforeEach(() => {
    mocks.settings.defaultPlaybackSpeed = 1.25
    mocks.setPlaybackRate.mockReset()
    mocks.embed = null
    const queue = [makeVideo(1), makeVideo(2)]
    usePlayerStore.setState({
      currentVideo: queue[0],
      queue,
      currentPosition: 0,
      playerState: PLAYER_STATE.FULLSCREEN,
      isPlaying: true,
      isMinimizing: false,
      playbackRate: null,
      playbackRateNotice: null,
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    Reflect.deleteProperty(HTMLElement.prototype, 'isContentEditable')
  })

  it('starts from the default speed of the settings', () => {
    const { container } = renderPlayer()

    expect(rate()).toBe(1.25)
    expect(
      area(container, styles.channelRow).getByRole('button', { name: BUTTON }),
    ).toHaveTextContent('1.25×')
  })

  it.each([
    ['expanded player', PLAYER_STATE.FULLSCREEN, 'channelRow'],
    ['mini player', PLAYER_STATE.MINI, 'miniControls'],
  ])('applies the step chosen from the menu of the %s', async (_, playerState, className) => {
    const user = userEvent.setup()
    usePlayerStore.setState({ playerState })
    const { container } = renderPlayer()
    const button = area(container, styles[className]).getByRole('button', { name: BUTTON })

    await user.click(button)
    const items = screen.getAllByRole('menuitemradio')
    expect(items.map((item) => item.textContent)).toEqual([
      '0.25×',
      '0.5×',
      '0.75×',
      'player.playbackSpeed.normal',
      '1.25×',
      '1.5×',
      '1.75×',
      '2×',
    ])
    expect(screen.getByRole('menuitemradio', { name: '1.25×' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    await user.click(screen.getByRole('menuitemradio', { name: '1.5×' }))

    expect(mocks.setPlaybackRate).toHaveBeenCalledWith(1.5)
    expect(button).toHaveTextContent('1.5×')
    expect(button).toHaveAccessibleName('player.playbackSpeed.button 1.5×')
    expect(rate()).toBe(1.5)
    expect(mocks.settings.defaultPlaybackSpeed).toBe(1.25)
  })

  it('keeps following the default speed when the player only echoes it back', () => {
    renderPlayer()

    act(() => mocks.embed?.onPlaybackRateChange(1.25))

    expect(usePlayerStore.getState().playbackRate).toBeNull()
  })

  it('keeps the speed across videos and player states', () => {
    renderPlayer()
    press('>')

    act(() => usePlayerStore.getState().playNext())
    expect(mocks.embed?.videoId).toBe('yt2')
    expect(rate()).toBe(1.5)

    act(() => usePlayerStore.getState().setPlayerState(PLAYER_STATE.MINI))
    expect(rate()).toBe(1.5)
  })

  it('follows a speed chosen inside the YouTube player', () => {
    const { container } = renderPlayer()

    act(() => mocks.embed?.onPlaybackRateChange(1.75))

    expect(
      area(container, styles.channelRow).getByRole('button', { name: BUTTON }),
    ).toHaveTextContent('1.75×')
    expect(mocks.setPlaybackRate).not.toHaveBeenCalled()
  })

  it.each([PLAYER_STATE.FULLSCREEN, PLAYER_STATE.MINI])(
    'steps through speeds with the keyboard in the %s player',
    (playerState) => {
      usePlayerStore.setState({ playerState })
      renderPlayer()

      press('>')
      expect(rate()).toBe(1.5)
      press('.')
      expect(rate()).toBe(1.75)
      press('<')
      expect(rate()).toBe(1.5)
      press(',')
      expect(rate()).toBe(1.25)
      expect(mocks.setPlaybackRate).toHaveBeenLastCalledWith(1.25)
    },
  )

  it('clamps keyboard steps at 0.25 and 2', () => {
    renderPlayer()

    for (let i = 0; i < 10; i++) press('>')
    expect(rate()).toBe(2)
    for (let i = 0; i < 10; i++) press('<')
    expect(rate()).toBe(0.25)
  })

  it('moves to the neighbouring step from a speed between two steps', () => {
    mocks.settings.defaultPlaybackSpeed = 1.1
    renderPlayer()

    press('>')

    expect(rate()).toBe(1.25)
  })

  it('ignores the shortcuts while typing, when handled elsewhere or with a modifier', () => {
    Object.defineProperty(HTMLElement.prototype, 'isContentEditable', {
      configurable: true,
      get(this: HTMLElement) {
        return this.getAttribute('contenteditable') === 'true'
      },
    })
    renderPlayer()

    press('>', screen.getByRole('textbox', { name: 'field' }))
    press('>', screen.getByRole('textbox', { name: 'area' }))
    press('>', screen.getByRole('combobox', { name: 'list' }))
    press('>', screen.getByTestId('editable'))
    press('>', document.body, { ctrlKey: true })
    press('>', document.body, { metaKey: true })
    press('.', document.body, { shiftKey: false })
    const handled = new KeyboardEvent('keydown', { key: '>', bubbles: true, cancelable: true })
    handled.preventDefault()
    act(() => {
      document.body.dispatchEvent(handled)
    })

    expect(rate()).toBe(1.25)
  })

  it('announces a speed changed by shortcut, then clears the message', () => {
    vi.useFakeTimers()
    renderPlayer()
    const status = screen.getByRole('status')
    expect(status).toBeEmptyDOMElement()

    press('>')
    expect(status).toHaveTextContent('player.playbackSpeed.feedback 1.5×')

    act(() => vi.advanceTimersByTime(2000))
    expect(status).toBeEmptyDOMElement()
  })

  it('closes only the speed menu on Escape', async () => {
    const user = userEvent.setup()
    usePlayerStore.setState({ playerState: PLAYER_STATE.MINI })
    const { container } = renderPlayer()
    const button = area(container, styles.miniControls).getByRole('button', { name: BUTTON })
    await user.click(button)

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(button).toHaveFocus()
    expect(usePlayerStore.getState().playerState).toBe(PLAYER_STATE.MINI)
    expect(usePlayerStore.getState().currentVideo).not.toBeNull()
  })
})
