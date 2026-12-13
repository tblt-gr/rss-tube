import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Video } from '@shared/schemas/video.schema'
import { useDescriptionLinks } from '@/features/player/hooks/use-description-links'
import { usePlayerSuggestions } from '@/features/player/hooks/use-player-suggestions'
import { useChannelNavigateWithSubscribeCheck } from '@/hooks/use-channel-navigate-with-subscribe-check'
import { playerPlaybackBridge } from '@/stores/player-playback-bridge'
import { PLAYER_STATE, usePlayerStore, type PlayerState } from '@/stores/player-store'
import { useToastStore } from '@/stores/toast-store'

const mocks = vi.hoisted(() => ({
  materialize: vi.fn(),
  resolve: vi.fn(),
  navigate: vi.fn(),
  channels: [] as Array<{ youtubeChannelId: string; name: string }>,
}))

vi.mock('@/api/videos', () => ({
  useMaterializeExternalVideo: () => ({ mutateAsync: mocks.materialize }),
}))

vi.mock('@/api/channels', () => ({
  useChannels: () => ({ data: mocks.channels, isLoading: false }),
  useResolveChannel: () => ({ mutateAsync: mocks.resolve }),
}))

vi.mock('react-router', () => ({
  useNavigate: () => mocks.navigate,
}))

const TARGET_ID = 's3RdriI6sa0'

const makeVideo = (id: number, youtubeId = `youtube-${id}`): Video => ({
  id,
  youtubeId,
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

const videoLink = (startSeconds: number | null = null) =>
  ({ kind: 'video', youtubeId: TARGET_ID, startSeconds }) as const

function renderLinks() {
  return renderHook(() => {
    const { handleSuggestionPlay } = usePlayerSuggestions()
    const channelNavigation = useChannelNavigateWithSubscribeCheck()
    const { handleYoutubeLinkClick } = useDescriptionLinks({
      onPlayVideo: handleSuggestionPlay,
      navigateToChannel: channelNavigation.navigateToChannel,
    })
    return { handleYoutubeLinkClick, pendingChannel: channelNavigation.pendingChannel }
  })
}

function setQueue(queue: Video[], playerState: PlayerState = PLAYER_STATE.MINI) {
  usePlayerStore.setState({
    queue,
    currentVideo: queue[0],
    currentPosition: 0,
    playerState,
    pendingStart: null,
    isMinimizing: false,
  })
}

const errorToasts = () => useToastStore.getState().toasts.filter((toast) => toast.type === 'error')

describe('useDescriptionLinks', () => {
  const seekTo = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    mocks.channels = []
    mocks.materialize.mockResolvedValue({ ...makeVideo(9, TARGET_ID), isEphemeral: true })
    playerPlaybackBridge.setSeekTo(seekTo)
    useToastStore.setState({ toasts: [] })
    setQueue([makeVideo(1)])
  })

  afterEach(() => {
    playerPlaybackBridge.clear()
  })

  describe('video links', () => {
    it('materializes the video and replaces a single-item queue at the offset', async () => {
      const { result } = renderLinks()

      await act(async () => result.current.handleYoutubeLinkClick(videoLink(90)))

      expect(mocks.materialize).toHaveBeenCalledWith(TARGET_ID)
      const state = usePlayerStore.getState()
      expect(state.queue.map((video) => video.id)).toEqual([9])
      expect(state.currentVideo?.isEphemeral).toBe(false)
      expect(state.pendingStart).toBe(90)
      expect(state.playerState).toBe(PLAYER_STATE.MINI)
    })

    it('inserts after the current video of an active queue', async () => {
      setQueue([makeVideo(1), makeVideo(2)])
      const { result } = renderLinks()

      await act(async () => result.current.handleYoutubeLinkClick(videoLink()))

      const state = usePlayerStore.getState()
      expect(state.queue.map((video) => video.id)).toEqual([1, 9, 2])
      expect(state.currentVideo?.id).toBe(9)
      expect(state.pendingStart).toBeNull()
    })

    it('does not collide with an ephemeral current video', async () => {
      setQueue([makeVideo(-1), makeVideo(2)])
      const { result } = renderLinks()

      await act(async () => result.current.handleYoutubeLinkClick(videoLink()))

      expect(usePlayerStore.getState().queue.map((video) => video.id)).toEqual([-1, 9, 2])
    })

    it('seeks when the link targets the current video with an offset', async () => {
      setQueue([makeVideo(9, TARGET_ID)])
      const { result } = renderLinks()

      await act(async () => result.current.handleYoutubeLinkClick(videoLink(90)))

      expect(seekTo).toHaveBeenCalledWith(90)
      expect(mocks.materialize).not.toHaveBeenCalled()
      expect(usePlayerStore.getState().pendingStart).toBeNull()
    })

    it('does nothing when the link targets the current video without offset', async () => {
      setQueue([makeVideo(9, TARGET_ID)])
      const { result } = renderLinks()

      await act(async () => result.current.handleYoutubeLinkClick(videoLink()))

      expect(seekTo).not.toHaveBeenCalled()
      expect(mocks.materialize).not.toHaveBeenCalled()
    })

    it('seeks when the target became current while it was being resolved', async () => {
      mocks.materialize.mockImplementation(async () => {
        setQueue([makeVideo(9, TARGET_ID)])
        return makeVideo(9, TARGET_ID)
      })
      const { result } = renderLinks()

      await act(async () => result.current.handleYoutubeLinkClick(videoLink(90)))

      expect(seekTo).toHaveBeenCalledWith(90)
      expect(usePlayerStore.getState().pendingStart).toBeNull()
    })

    it('ignores further clicks while a video is being resolved', async () => {
      let finish: (video: Video) => void = () => {}
      mocks.materialize.mockReturnValue(new Promise<Video>((resolve) => (finish = resolve)))
      const { result } = renderLinks()

      act(() => {
        void result.current.handleYoutubeLinkClick(videoLink())
        void result.current.handleYoutubeLinkClick(videoLink())
      })
      expect(mocks.materialize).toHaveBeenCalledOnce()

      await act(async () => finish(makeVideo(9, TARGET_ID)))
      setQueue([makeVideo(1)])
      mocks.materialize.mockResolvedValue(makeVideo(9, TARGET_ID))
      await act(async () => result.current.handleYoutubeLinkClick(videoLink()))

      expect(mocks.materialize).toHaveBeenCalledTimes(2)
    })

    it('shows an error toast and leaves the player untouched on failure', async () => {
      mocks.materialize.mockRejectedValueOnce(new Error('nope'))
      const { result } = renderLinks()

      await act(async () => result.current.handleYoutubeLinkClick(videoLink(90)))

      expect(errorToasts().map((toast) => toast.message)).toEqual(['toast.descriptionLinkError'])
      expect(usePlayerStore.getState().currentVideo?.id).toBe(1)
      expect(usePlayerStore.getState().pendingStart).toBeNull()

      await act(async () => result.current.handleYoutubeLinkClick(videoLink()))
      expect(usePlayerStore.getState().currentVideo?.id).toBe(9)
    })
  })

  describe('channel links', () => {
    it('navigates to a subscribed channel id without any request', async () => {
      mocks.channels = [{ youtubeChannelId: 'UCsub', name: 'Subscribed' }]
      setQueue([makeVideo(1)], PLAYER_STATE.FULLSCREEN)
      const { result } = renderLinks()

      await act(async () =>
        result.current.handleYoutubeLinkClick({ kind: 'channel', youtubeChannelId: 'UCsub' }),
      )

      expect(mocks.resolve).not.toHaveBeenCalled()
      expect(usePlayerStore.getState().isMinimizing).toBe(true)
      expect(mocks.navigate).toHaveBeenCalledWith('/channel/UCsub')
    })

    it('resolves a channel url and navigates when subscribed', async () => {
      mocks.channels = [{ youtubeChannelId: 'UCsub', name: 'Subscribed' }]
      mocks.resolve.mockResolvedValue({ youtubeChannelId: 'UCsub', name: 'Subscribed' })
      const { result } = renderLinks()

      await act(async () =>
        result.current.handleYoutubeLinkClick({
          kind: 'channelUrl',
          url: 'https://www.youtube.com/@sub',
        }),
      )

      expect(mocks.resolve).toHaveBeenCalledWith('https://www.youtube.com/@sub')
      expect(mocks.navigate).toHaveBeenCalledWith('/channel/UCsub')
      expect(result.current.pendingChannel).toBeNull()
    })

    it('asks to subscribe to an unsubscribed channel id with its resolved name', async () => {
      mocks.resolve.mockResolvedValue({ youtubeChannelId: 'UCnew', name: 'New Channel' })
      const { result } = renderLinks()

      await act(async () =>
        result.current.handleYoutubeLinkClick({ kind: 'channel', youtubeChannelId: 'UCnew' }),
      )

      expect(mocks.resolve).toHaveBeenCalledWith('UCnew')
      expect(result.current.pendingChannel).toEqual({ youtubeId: 'UCnew', name: 'New Channel' })
      expect(mocks.navigate).not.toHaveBeenCalled()
    })

    it.each([
      [{ kind: 'channelUrl', url: 'https://www.youtube.com/@handle' }, '@handle'],
      [{ kind: 'channelUrl', url: 'https://www.youtube.com/c/Caf%C3%A9' }, 'Café'],
      [{ kind: 'channelUrl', url: 'https://www.youtube.com/user/100%' }, '100%'],
      [{ kind: 'channel', youtubeChannelId: 'UCnew' }, 'UCnew'],
    ] as const)('falls back to the link segment when the name is unknown', async (link, name) => {
      mocks.resolve.mockResolvedValue({ youtubeChannelId: 'UCnew', name: null })
      const { result } = renderLinks()

      await act(async () => result.current.handleYoutubeLinkClick(link))

      expect(result.current.pendingChannel).toEqual({ youtubeId: 'UCnew', name })
    })

    it('ignores further clicks while pending and toasts on failure', async () => {
      let fail: (error: Error) => void = () => {}
      mocks.resolve.mockReturnValue(new Promise((_resolve, reject) => (fail = reject)))
      const link = { kind: 'channelUrl', url: 'https://www.youtube.com/@handle' } as const
      const { result } = renderLinks()

      act(() => {
        void result.current.handleYoutubeLinkClick(link)
        void result.current.handleYoutubeLinkClick(link)
      })
      expect(mocks.resolve).toHaveBeenCalledOnce()

      await act(async () => fail(new Error('404')))

      expect(errorToasts().map((toast) => toast.message)).toEqual(['toast.descriptionLinkError'])
      expect(result.current.pendingChannel).toBeNull()
      expect(mocks.navigate).not.toHaveBeenCalled()
    })
  })

  describe('when the player is closed while a link is resolving', () => {
    function deferred<T>() {
      let resolve!: (value: T) => void
      const promise = new Promise<T>((done) => {
        resolve = done
      })
      return { promise, resolve }
    }

    it('does not reopen the player for a video link', async () => {
      const materialization = deferred<Video>()
      mocks.materialize.mockReturnValue(materialization.promise)
      const { result } = renderLinks()

      await act(async () => {
        const opening = result.current.handleYoutubeLinkClick(videoLink())
        usePlayerStore.getState().close()
        materialization.resolve(makeVideo(9, TARGET_ID))
        await opening
      })

      expect(usePlayerStore.getState().playerState).toBe(PLAYER_STATE.HIDDEN)
      expect(usePlayerStore.getState().currentVideo).toBeNull()
    })

    it('does not replace a video the user moved to meanwhile', async () => {
      const materialization = deferred<Video>()
      mocks.materialize.mockReturnValue(materialization.promise)
      const { result } = renderLinks()

      await act(async () => {
        const opening = result.current.handleYoutubeLinkClick(videoLink())
        usePlayerStore.getState().play(makeVideo(2))
        materialization.resolve(makeVideo(9, TARGET_ID))
        await opening
      })

      expect(usePlayerStore.getState().currentVideo?.id).toBe(2)
    })

    it('does not navigate once the user has opened another page', async () => {
      const resolution = deferred<{ youtubeChannelId: string; name: string }>()
      mocks.resolve.mockReturnValue(resolution.promise)
      const { result } = renderLinks()

      await act(async () => {
        const opening = result.current.handleYoutubeLinkClick({
          kind: 'channelUrl',
          url: 'https://www.youtube.com/@someone',
        })
        window.history.pushState({}, '', '/history')
        resolution.resolve({ youtubeChannelId: 'UCsomeone', name: 'Someone' })
        await opening
      })
      window.history.pushState({}, '', '/')

      expect(result.current.pendingChannel).toBeNull()
    })

    it('does not navigate for a channel link', async () => {
      const resolution = deferred<{ youtubeChannelId: string; name: string }>()
      mocks.resolve.mockReturnValue(resolution.promise)
      const { result } = renderLinks()

      await act(async () => {
        const opening = result.current.handleYoutubeLinkClick({
          kind: 'channelUrl',
          url: 'https://www.youtube.com/@someone',
        })
        usePlayerStore.getState().close()
        resolution.resolve({ youtubeChannelId: 'UCsomeone', name: 'Someone' })
        await opening
      })

      expect(mocks.navigate).not.toHaveBeenCalled()
      expect(result.current.pendingChannel).toBeNull()
    })
  })
})
